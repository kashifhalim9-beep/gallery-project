import { useMemo, useRef, useState } from 'react'
import AdminPage from './pages/AdminPage.jsx'
import Icon from './components/Icon.jsx'
import PhotoCard from './components/PhotoCard.jsx'
import './App.css'

const initialPhotos = [
  {
    id: 1,
    title: 'Quiet morning',
    category: 'Nature',
    location: 'Dolomites, Italy',
    image:
      'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1000&q=85',
    size: 'photo-tall',
  },
  {
    id: 2,
    title: 'Lines & light',
    category: 'Architecture',
    location: 'Copenhagen, Denmark',
    image:
      'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1000&q=85',
    size: '',
  },
  {
    id: 3,
    title: 'The slow days',
    category: 'Portraits',
    location: 'Lisbon, Portugal',
    image:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=85',
    size: '',
  },
  {
    id: 4,
    title: 'Somewhere west',
    category: 'Travel',
    location: 'Big Sur, California',
    image:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85',
    size: 'photo-wide',
  },
  {
    id: 5,
    title: 'Blue hour',
    category: 'Architecture',
    location: 'Paris, France',
    image:
      'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=1000&q=85',
    size: '',
  },
  {
    id: 6,
    title: 'A little wild',
    category: 'Nature',
    location: 'Banff, Canada',
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=85',
    size: '',
  },
  {
    id: 7,
    title: 'Sunday in color',
    category: 'Travel',
    location: 'Marrakech, Morocco',
    image:
      'https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&w=1000&q=85',
    size: '',
  },
  {
    id: 8,
    title: 'Golden stillness',
    category: 'Nature',
    location: 'Joshua Tree, California',
    image:
      'https://images.unsplash.com/photo-1473580044384-7ba9967e16a0?auto=format&fit=crop&w=1000&q=85',
    size: '',
  },
]

const categories = [
  { name: 'All photos', icon: 'grid' },
  { name: 'Nature', icon: 'leaf' },
  { name: 'Architecture', icon: 'building' },
  { name: 'Portraits', icon: 'portrait' },
  { name: 'Travel', icon: 'plane' },
]

async function readApiResponse(response) {
  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.error || `Request failed with status ${response.status}.`)
  }
  return result
}

function App() {
  const [user, setUser] = useState(null)
  const [loginMode, setLoginMode] = useState('user')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [photos, setPhotos] = useState(initialPhotos)
  const [activeCategory, setActiveCategory] = useState('All photos')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState([])
  const [showFavorites, setShowFavorites] = useState(false)
  const [activeView, setActiveView] = useState('gallery')
  const [selectedPhoto, setSelectedPhoto] = useState(null)
  const [notice, setNotice] = useState('')
  const uploadRef = useRef(null)

  const visiblePhotos = useMemo(() => {
    const query = search.trim().toLowerCase()
    return photos.filter((photo) => {
      const matchesCategory =
        activeCategory === 'All photos' || photo.category === activeCategory
      const matchesFavorites = !showFavorites || favorites.includes(photo.id)
      const matchesSearch =
        !query ||
        `${photo.title} ${photo.category} ${photo.location}`
          .toLowerCase()
          .includes(query)
      return matchesCategory && matchesFavorites && matchesSearch
    })
  }, [activeCategory, favorites, photos, search, showFavorites])

  async function loadStoredPhotos() {
    const response = await fetch('/api/photos')
    const result = await readApiResponse(response)
    const deletedIds = new Set(result.deletedIds.map(String))
    const titleOverrides = result.titleOverrides
    const basePhotos = initialPhotos
      .filter((photo) => !deletedIds.has(String(photo.id)))
      .map((photo) => ({
        ...photo,
        title: titleOverrides[String(photo.id)] || photo.title,
      }))
    const storedUploads = result.uploads.map((photo) => ({ ...photo, isPersisted: true }))

    setPhotos((current) => [
      ...storedUploads,
      ...current.filter((photo) => photo.isLocalUpload),
      ...basePhotos,
    ])
  }

  async function signIn(event) {
    event.preventDefault()
    setNotice('')
    if (loginMode === 'admin') {
      try {
        const response = await fetch('/api/auth/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        })
        const result = await readApiResponse(response)
        setUser(result.user)
        setActiveView('admin')
        await loadStoredPhotos()
      } catch (error) {
        setNotice(error.message || 'Admin sign-in failed.')
      }
      return
    }

    setUser({ name: email.split('@')[0] || 'Alex', email, role: 'user' })
    try {
      await loadStoredPhotos()
    } catch (error) {
      setNotice(error.message || 'The gallery could not be loaded from the server.')
    }
  }

  function changeLoginMode(mode) {
    setLoginMode(mode)
    setEmail('')
    setPassword('')
    setNotice('')
  }

  async function signOut() {
    let logoutError = ''
    if (user?.role === 'admin') {
      try {
        const response = await fetch('/api/auth/admin/logout', { method: 'POST' })
        if (!response.ok) {
          const result = await response.json()
          throw new Error(result.error || `Logout failed with status ${response.status}.`)
        }
      } catch (error) {
        logoutError = `Could not confirm server logout: ${error.message || 'request failed.'}`
      }
    }

    setUser(null)
    setLoginMode('user')
    setEmail('')
    setPassword('')
    setNotice(logoutError)
    setActiveCategory('All photos')
    setShowFavorites(false)
    setSearch('')
    setActiveView('gallery')
  }

  function toggleFavorite(photoId) {
    setFavorites((current) =>
      current.includes(photoId)
        ? current.filter((id) => id !== photoId)
        : [...current, photoId],
    )
  }

  async function deletePhoto(photo) {
    try {
      if (!photo.isLocalUpload) {
        const response = await fetch(`/api/photos/${encodeURIComponent(photo.id)}`, {
          method: 'DELETE',
        })
        if (!response.ok) {
          const result = await response.json()
          throw new Error(result.error || `Delete failed with status ${response.status}.`)
        }
      }
      setPhotos((current) => current.filter((item) => item.id !== photo.id))
      setFavorites((current) => current.filter((id) => id !== photo.id))
      if (selectedPhoto?.id === photo.id) setSelectedPhoto(null)
      setNotice(`“${photo.title}” removed from your gallery.`)
      window.setTimeout(() => setNotice(''), 3500)
    } catch (error) {
      setNotice(error.message || 'Photo could not be deleted.')
    }
  }

  async function renamePhoto(photoId, title) {
    try {
      const photo = photos.find((item) => item.id === photoId)
      if (!photo?.isLocalUpload) {
        const response = await fetch(`/api/photos/${encodeURIComponent(photoId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        })
        await readApiResponse(response)
      }
      setPhotos((current) =>
        current.map((item) => (item.id === photoId ? { ...item, title } : item)),
      )
      setSelectedPhoto((current) =>
        current?.id === photoId ? { ...current, title } : current,
      )
      setNotice('Photo name updated.')
      window.setTimeout(() => setNotice(''), 3500)
      return true
    } catch (error) {
      setNotice(error.message || 'Photo name could not be updated.')
      return false
    }
  }

  async function uploadPhotos(event) {
    const input = event.target
    const files = Array.from(input.files || [])
    const imageFiles = files.filter((file) => file.type.startsWith('image/'))
    if (imageFiles.length === 0) {
      setNotice('Choose an image file to add to your gallery.')
      input.value = ''
      return
    }
    if (user.role === 'admin' && imageFiles.length > 10) {
      setNotice('You can upload up to 10 photos at a time.')
      input.value = ''
      return
    }

    try {
      let newPhotos
      if (user.role === 'admin') {
        const formData = new FormData()
        imageFiles.forEach((file) => formData.append('photos', file))
        const response = await fetch('/api/photos', { method: 'POST', body: formData })
        const result = await readApiResponse(response)
        newPhotos = result.photos.map((photo) => ({ ...photo, isPersisted: true }))
      } else {
        newPhotos = imageFiles.map((file, index) => ({
          id: `${Date.now()}-${index}`,
          title: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
          category: 'My uploads',
          location: 'Just added',
          image: URL.createObjectURL(file),
          size: '',
          isLocalUpload: true,
        }))
      }
      setPhotos((current) => [...newPhotos, ...current])
      setActiveCategory('All photos')
      setShowFavorites(false)
      setNotice(`${imageFiles.length} photo${imageFiles.length === 1 ? '' : 's'} added to your gallery.`)
      window.setTimeout(() => setNotice(''), 3500)
    } catch (error) {
      setNotice(error.message || 'Photos could not be uploaded.')
    } finally {
      input.value = ''
    }
  }

  if (!user) {
    return (
      <main className="login-page">
        <section className="login-visual">
          <div className="visual-top">
            <a className="brand brand-light" href="#home" aria-label="Folio home">
              <span className="brand-mark"><Icon name="photo" size={19} /></span>
              <span>folio<span className="brand-period">.</span></span>
            </a>
            <span className="visual-edition">YOUR PERSONAL SPACE</span>
          </div>
          <div className="visual-caption">
            <span className="eyebrow"><span className="eyebrow-line" /> A HOME FOR YOUR MOMENTS</span>
            <h1>Keep the<br />good things<br /><em>close.</em></h1>
            <p>A little space for the places, faces, and moments you never want to forget.</p>
            <div className="visual-credit">35° 41&apos; 22.2&quot; N &nbsp; 139° 41&apos; 30.1&quot; E</div>
          </div>
          <div className="visual-footer"><span>CAPTURED SLOWLY, KEPT FOREVER</span><span>01 — 08</span></div>
        </section>

        <section className="login-panel">
          <div className="login-panel-top">
            <span className="mobile-brand"><span className="brand-mark"><Icon name="photo" size={18} /></span> folio<span className="brand-period">.</span></span>
            <span className="login-helper">New around here? <span>Your gallery is waiting.</span></span>
          </div>
          <div className="login-content">
            <div className="login-mode-switch" role="group" aria-label="Choose sign-in type">
              <button
                className={`login-mode-option ${loginMode === 'user' ? 'selected' : ''}`}
                type="button"
                aria-pressed={loginMode === 'user'}
                onClick={() => changeLoginMode('user')}
              >
                User
              </button>
              <button
                className={`login-mode-option ${loginMode === 'admin' ? 'selected' : ''}`}
                type="button"
                aria-pressed={loginMode === 'admin'}
                onClick={() => changeLoginMode('admin')}
              >
                Admin
              </button>
            </div>
            <div className="login-kicker">{loginMode === 'admin' ? 'ADMINISTRATOR ACCESS' : 'WELCOME BACK'}</div>
            <h2>{loginMode === 'admin' ? <>Admin sign in to<br />your dashboard.</> : <>Sign in to your<br />little corner.</>}</h2>
            <p className="login-description">{loginMode === 'admin' ? 'Sign in with your administrator account.' : 'Pick up right where your memories left off.'}</p>
            <form className="login-form" onSubmit={signIn}>
              <label htmlFor="email">{loginMode === 'admin' ? 'Admin email address' : 'Email address'}</label>
              <input
                id="email"
                type="email"
                placeholder={loginMode === 'admin' ? 'admin@folio.com' : 'you@example.com'}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <div className="password-label">
                <label htmlFor="password">Password</label>
                <button type="button" className="text-button" onClick={() => setNotice('This demo does not use a real password reset.')}>Forgot password?</button>
              </div>
              <input
                id="password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button className="primary-button login-submit" type="submit">{loginMode === 'admin' ? 'Enter admin dashboard' : 'Enter your gallery'} <Icon name="arrow" size={17} /></button>
            </form>
            <div className="demo-note"><span className="demo-dot" /> {loginMode === 'admin' ? 'Admin demo access — use your administrator credentials.' : 'Demo access — use any email and password.'}</div>
            {notice && <p className="form-notice" role="status">{notice}</p>}
          </div>
          <div className="login-bottom"><span>MADE FOR THE MOMENTS THAT MATTER</span><span>© FOLIO 2024</span></div>
        </section>
      </main>
    )
  }

  const firstName = user.name
    .split(/[._-]/)
    .filter(Boolean)[0]
    .replace(/^\w/, (letter) => letter.toUpperCase())

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand brand-dark" href="#gallery" aria-label="Folio home">
          <span className="brand-mark"><Icon name="photo" size={19} /></span>
          <span>folio<span className="brand-period">.</span></span>
        </a>
        <div className="sidebar-section-label">LIBRARY</div>
        <nav className="side-nav" aria-label="Photo categories">
          {categories.map((category) => (
            <button
              className={`nav-item ${activeCategory === category.name && !showFavorites ? 'active' : ''}`}
              key={category.name}
              onClick={() => {
                setActiveCategory(category.name)
                setShowFavorites(false)
                setActiveView('gallery')
              }}
            >
              <Icon name={category.icon} size={18} />
              <span>{category.name}</span>
              <span className="nav-count">
                {category.name === 'All photos'
                  ? photos.length
                  : photos.filter((photo) => photo.category === category.name).length}
              </span>
            </button>
          ))}
          <button
            className={`nav-item ${activeCategory === 'My uploads' && !showFavorites ? 'active' : ''}`}
            onClick={() => {
              setActiveCategory('My uploads')
              setShowFavorites(false)
              setActiveView('gallery')
            }}
          >
            <Icon name="upload" size={18} />
            <span>My uploads</span>
            <span className="nav-count">{photos.filter((photo) => photo.category === 'My uploads').length}</span>
          </button>
          <button
            className={`nav-item ${showFavorites ? 'active' : ''}`}
            onClick={() => {
              setShowFavorites((current) => !current)
              setActiveView('gallery')
            }}
          >
            <Icon name="heart" size={18} />
            <span>Favorites</span>
            <span className="nav-count">{favorites.length}</span>
          </button>
          <div className="nav-divider" />
          {user.role === 'admin' && (
            <button
              className={`nav-item admin-nav-item ${activeView === 'admin' ? 'active' : ''}`}
              onClick={() => setActiveView('admin')}
            >
              <Icon name="building" size={18} />
              <span>Admin dashboard</span>
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="storage-card">
            <div className="storage-icon"><Icon name="photo" size={17} /></div>
            <div className="storage-copy"><strong>Your space</strong><span>Looking lovely in here.</span></div>
            <span className="storage-sparkle">✳</span>
          </div>
          <div className="account-row">
            <div className="avatar">{firstName.slice(0, 1)}</div>
            <div className="account-copy"><strong>{firstName}’s gallery</strong><span>Personal space</span></div>
            <button className="icon-button logout-button" onClick={signOut} aria-label="Log out" title="Log out"><Icon name="logout" size={18} /></button>
          </div>
        </div>
      </aside>

      <section className="main-content" id="gallery">
        <header className="topbar">
          <div className="breadcrumb"><span>{activeView === 'admin' ? 'ADMINISTRATION' : 'YOUR SPACE'}</span><span className="breadcrumb-slash">/</span><strong>{activeView === 'admin' ? 'Overview' : showFavorites ? 'Favorites' : activeCategory}</strong></div>
          <div className="topbar-right">
            <div className="search-wrap"><Icon name="search" size={17} /><input type="search" placeholder="Find a memory..." value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search photos" /><kbd>⌘ K</kbd></div>
            <button className="avatar top-avatar" title={`${firstName}’s account`}>{firstName.slice(0, 1)}</button>
          </div>
        </header>
        <input ref={uploadRef} className="visually-hidden" type="file" accept="image/*" multiple onChange={uploadPhotos} />

        {activeView === 'admin' && user.role === 'admin' ? (
          <AdminPage
            photos={photos}
            favoritesCount={favorites.length}
            onOpenPhoto={setSelectedPhoto}
            onDeletePhoto={deletePhoto}
            onRenamePhoto={renamePhoto}
            onUploadClick={() => uploadRef.current?.click()}
            onLogout={signOut}
          />
        ) : <div className="gallery-body">
          <section className="welcome-row">
            <div>
              <div className="date-line">THURSDAY, NOVEMBER 5 <span className="date-sparkle">✳</span></div>
              <h1>Good to see you, {firstName}<span className="wave">.</span></h1>
              <p>Every photo has a little story. Here are yours.</p>
            </div>
            <button className="primary-button upload-button" onClick={() => uploadRef.current?.click()}><Icon name="upload" size={17} /> Add photos</button>
          </section>

          <section className="collection-banner">
            <img src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1400&q=85" alt="" />
            <div className="banner-shade" />
            <div className="banner-content">
              <span className="banner-label"><span /> YOUR COLLECTION</span>
              <h2>Little moments,<br />beautifully kept.</h2>
              <div className="banner-meta">{photos.length} photographs <span>·</span> {categories.length} collections <span>·</span> all yours</div>
            </div>
            <div className="banner-mark">F<span>.</span></div>
          </section>

          <div className="gallery-heading">
            <div><span className="section-eyebrow">{showFavorites ? 'THE ONES YOU LOVE' : 'A FEW FAVORITES FROM YOUR COLLECTION'}</span><h2>{showFavorites ? 'Saved for later' : activeCategory === 'All photos' ? 'Your photographs' : activeCategory}</h2></div>
            <span className="photo-total">{visiblePhotos.length.toString().padStart(2, '0')} PHOTOS</span>
          </div>

          {visiblePhotos.length > 0 ? (
            <div className="photo-grid">
              {visiblePhotos.map((photo) => (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  isFavorite={favorites.includes(photo.id)}
                  onOpen={setSelectedPhoto}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state"><div className="empty-icon"><Icon name="photo" size={24} /></div><h3>No photos just yet</h3><p>{search ? 'Try another search, or clear the search field.' : 'Add a few photos and make this space yours.'}</p>{!search && <button className="text-button" onClick={() => uploadRef.current?.click()}>Upload your first photo <Icon name="arrow" size={15} /></button>}</div>
          )}
          <footer className="gallery-footer"><span>THERE’S MORE TO COME</span><span>KEEP COLLECTING THE GOOD STUFF <span className="footer-sparkle">✳</span></span></footer>
        </div>}
      </section>

      {notice && <div className="toast" role="status">{notice}</div>}
      {selectedPhoto && (
        <div className="modal-backdrop" role="presentation" onClick={() => setSelectedPhoto(null)}>
          <section className="photo-modal" role="dialog" aria-modal="true" aria-label={selectedPhoto.title} onClick={(event) => event.stopPropagation()}>
            <img src={selectedPhoto.image} alt={selectedPhoto.title} />
            <button className="modal-close" onClick={() => setSelectedPhoto(null)} aria-label="Close preview"><Icon name="close" size={20} /></button>
            <div className="modal-caption"><div><span className="photo-category">{selectedPhoto.category}</span><h2>{selectedPhoto.title}</h2><p>{selectedPhoto.location}</p></div><button className={`favorite-button modal-favorite ${favorites.includes(selectedPhoto.id) ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(selectedPhoto.id)} aria-label="Toggle favorite"><Icon name="heart" size={19} /></button></div>
          </section>
        </div>
      )}
    </main>
  )
}

export default App
