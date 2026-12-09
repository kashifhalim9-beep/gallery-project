import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import dotenv from 'dotenv'
import express from 'express'
import { GridFSBucket, MongoClient, ObjectId } from 'mongodb'
import multer from 'multer'

const serverDirectory = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(serverDirectory, '.env') })

const port = Number(process.env.PORT || 3001)
const databaseName = process.env.MONGODB_DATABASE || 'folio_gallery'
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const adminPassword = process.env.ADMIN_PASSWORD
const sessionSecret = process.env.ADMIN_SESSION_SECRET
const sessionCookie = 'folio_admin'
const sessionDurationMs = 8 * 60 * 60 * 1000
const uploadLimit = 10
const uploadSizeLimit = 10 * 1024 * 1024

let adminUsers
let photos
let photoTitles
let deletedPhotos
let imageBucket

const app = express()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: uploadSizeLimit, files: uploadLimit },
  fileFilter: (request, file, callback) => {
    if (!file.mimetype.startsWith('image/')) {
      callback(new Error('Only image files can be uploaded.'))
      return
    }
    callback(null, true)
  },
})

app.use(express.json({ limit: '1mb' }))

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString('hex')
}

function passwordsMatch(password, admin) {
  const expected = Buffer.from(admin.passwordHash, 'hex')
  const actual = Buffer.from(hashPassword(password, Buffer.from(admin.salt, 'hex')), 'hex')
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function createSessionToken(email) {
  const payload = Buffer.from(
    JSON.stringify({ email, expiresAt: Date.now() + sessionDurationMs }),
  ).toString('base64url')
  const signature = createHmac('sha256', sessionSecret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function readSessionToken(request) {
  const cookie = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookie}=`))
  if (!cookie) return null

  let token
  try {
    token = decodeURIComponent(cookie.slice(sessionCookie.length + 1))
  } catch {
    return null
  }
  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra) return null

  const expected = createHmac('sha256', sessionSecret).update(payload).digest()
  const actual = Buffer.from(signature, 'base64url')
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return session.expiresAt > Date.now() ? session : null
  } catch {
    return null
  }
}

function requireAdmin(request, response, next) {
  const session = readSessionToken(request)
  if (!session?.email) {
    response.status(401).json({ error: 'Admin sign-in is required.' })
    return
  }

  adminUsers
    .findOne({ _id: session.email, role: 'admin' }, { projection: { _id: 1, email: 1, role: 1 } })
    .then((admin) => {
      if (!admin) {
        response.status(401).json({ error: 'Admin sign-in is required.' })
        return
      }
      request.admin = admin
      next()
    })
    .catch(next)
}

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next)
  }
}

function photoResponse(photo) {
  return {
    id: photo._id,
    title: photo.title,
    category: photo.category,
    location: photo.location,
    image: `/api/photos/${encodeURIComponent(photo._id)}/image`,
    size: '',
  }
}

app.get('/api/health', (request, response) => {
  response.json({ status: 'ok' })
})

app.post('/api/auth/admin/login', asyncRoute(async (request, response) => {
  const email = typeof request.body.email === 'string'
    ? request.body.email.trim().toLowerCase()
    : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  const admin = await adminUsers.findOne({ _id: email, role: 'admin' })

  if (!admin || !passwordsMatch(password, admin)) {
    response.status(401).json({ error: 'Incorrect admin email or password.' })
    return
  }

  response.cookie(sessionCookie, createSessionToken(admin.email), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: sessionDurationMs,
    path: '/',
  })
  response.json({ user: { name: 'Admin', email: admin.email, role: admin.role } })
}))

app.post('/api/auth/admin/logout', (request, response) => {
  response.clearCookie(sessionCookie, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
  response.status(204).end()
})

app.get('/api/photos', asyncRoute(async (request, response) => {
  const [uploads, titles, deleted] = await Promise.all([
    photos.find({}).sort({ createdAt: -1 }).toArray(),
    photoTitles.find({}).toArray(),
    deletedPhotos.find({}).project({ _id: 1 }).toArray(),
  ])
  response.json({
    uploads: uploads.map(photoResponse),
    titleOverrides: Object.fromEntries(titles.map(({ _id, title }) => [_id, title])),
    deletedIds: deleted.map(({ _id }) => _id),
  })
}))

app.get('/api/photos/:photoId/image', asyncRoute(async (request, response) => {
  const photo = await photos.findOne(
    { _id: request.params.photoId },
    { projection: { fileId: 1, contentType: 1 } },
  )
  if (!photo) {
    response.status(404).json({ error: 'Photo not found.' })
    return
  }

  response.type(photo.contentType || 'application/octet-stream')
  imageBucket.openDownloadStream(photo.fileId)
    .on('error', (error) => {
      if (response.headersSent) {
        response.destroy(error)
        return
      }
      response.status(404).json({ error: 'Photo file not found.' })
    })
    .pipe(response)
}))

app.post(
  '/api/photos',
  requireAdmin,
  upload.array('photos', uploadLimit),
  asyncRoute(async (request, response) => {
    const files = request.files || []
    if (files.length === 0) {
      response.status(400).json({ error: 'Choose at least one image to upload.' })
      return
    }

    const insertedIds = []
    const fileIds = []
    try {
      const savedPhotos = []
      for (const file of files) {
        const uploadStream = imageBucket.openUploadStream(file.originalname, {
          metadata: { contentType: file.mimetype },
        })
        await pipeline(Readable.from([file.buffer]), uploadStream)
        fileIds.push(uploadStream.id)

        const photo = {
          _id: new ObjectId().toHexString(),
          title: file.originalname.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
          category: 'My uploads',
          location: 'Just added',
          fileId: uploadStream.id,
          contentType: file.mimetype,
          createdAt: new Date(),
        }
        await photos.insertOne(photo)
        insertedIds.push(photo._id)
        savedPhotos.push(photoResponse(photo))
      }
      response.status(201).json({ photos: savedPhotos })
    } catch (error) {
      await photos.deleteMany({ _id: { $in: insertedIds } })
      const cleanup = await Promise.allSettled(fileIds.map((id) => imageBucket.delete(id)))
      const cleanupErrors = cleanup.filter((result) => result.status === 'rejected')
      if (cleanupErrors.length) {
        console.error('Failed to clean up incomplete photo uploads:', cleanupErrors)
      }
      throw error
    }
  }),
)

app.patch('/api/photos/:photoId', requireAdmin, asyncRoute(async (request, response) => {
  const title = typeof request.body.title === 'string' ? request.body.title.trim() : ''
  if (!title || title.length > 120) {
    response.status(400).json({ error: 'Photo names must be between 1 and 120 characters.' })
    return
  }

  const photoId = request.params.photoId
  const uploadedPhoto = await photos.findOne({ _id: photoId }, { projection: { _id: 1 } })
  if (uploadedPhoto) {
    await photos.updateOne({ _id: photoId }, { $set: { title, updatedAt: new Date() } })
  } else {
    await photoTitles.updateOne(
      { _id: photoId },
      { $set: { title, updatedAt: new Date() } },
      { upsert: true },
    )
  }
  await deletedPhotos.deleteOne({ _id: photoId })
  response.json({ id: photoId, title })
}))

app.delete('/api/photos/:photoId', requireAdmin, asyncRoute(async (request, response) => {
  const photoId = request.params.photoId
  const uploadedPhoto = await photos.findOne({ _id: photoId })
  if (uploadedPhoto) {
    await photos.deleteOne({ _id: photoId })
    await imageBucket.delete(uploadedPhoto.fileId)
  } else {
    await deletedPhotos.updateOne(
      { _id: photoId },
      { $set: { deletedAt: new Date() } },
      { upsert: true },
    )
  }
  await photoTitles.deleteOne({ _id: photoId })
  response.status(204).end()
}))

app.use('/api', (request, response) => {
  response.status(404).json({ error: 'API route not found.' })
})

const clientBuildDirectory = resolve(serverDirectory, '../client/dist')
if (existsSync(clientBuildDirectory)) {
  app.use(express.static(clientBuildDirectory))
  app.get('*', (request, response, next) => {
    response.sendFile(resolve(clientBuildDirectory, 'index.html'), (error) => {
      if (error) next(error)
    })
  })
}

app.use((error, request, response, next) => {
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    response.status(status).json({
      error: error.code === 'LIMIT_FILE_SIZE'
        ? 'Each image must be 10 MB or smaller.'
        : 'Upload up to 10 images per request.',
    })
    return
  }
  if (error.message === 'Only image files can be uploaded.') {
    response.status(400).json({ error: error.message })
    return
  }
  console.error(error)
  response.status(500).json({ error: 'The server could not complete the request.' })
})

async function startServer() {
  const missingSettings = [
    ['MONGODB_URI', process.env.MONGODB_URI],
    ['ADMIN_EMAIL', adminEmail],
    ['ADMIN_PASSWORD', adminPassword],
    ['ADMIN_SESSION_SECRET', sessionSecret],
  ].filter(([, value]) => !value).map(([name]) => name)

  if (missingSettings.length) {
    throw new Error(`Missing server settings: ${missingSettings.join(', ')}. Configure server/.env.`)
  }
  if (sessionSecret.length < 32 || sessionSecret.startsWith('replace-this')) {
    throw new Error('ADMIN_SESSION_SECRET must be a unique random value of at least 32 characters.')
  }
  if (adminPassword.length < 12 || adminPassword === 'admin123' || adminPassword.startsWith('replace-with-')) {
    throw new Error('ADMIN_PASSWORD must be a private password of at least 12 characters.')
  }

  const mongoClient = new MongoClient(process.env.MONGODB_URI)
  await mongoClient.connect()
  const database = mongoClient.db(databaseName)
  adminUsers = database.collection('admins')
  photos = database.collection('photos')
  photoTitles = database.collection('photo_titles')
  deletedPhotos = database.collection('deleted_photos')
  imageBucket = new GridFSBucket(database, { bucketName: 'gallery_images' })

  const salt = randomBytes(16)
  await adminUsers.updateOne(
    { _id: adminEmail },
    {
      $set: {
        email: adminEmail,
        role: 'admin',
        salt: salt.toString('hex'),
        passwordHash: hashPassword(adminPassword, salt),
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true },
  )

  const server = app.listen(port)
  try {
    await once(server, 'listening')
  } catch (error) {
    await mongoClient.close()
    if (error.code === 'EADDRINUSE') {
      throw new Error(`Port ${port} is already in use. Stop the existing server or choose a different PORT.`)
    }
    throw error
  }
  console.log(`Folio API listening on http://localhost:${port}`)

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(() => {
        mongoClient.close().finally(() => {
          process.exitCode = 0
        })
      })
    })
  }
}

startServer().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})