import { useMemo, useState } from 'react'
import Icon from '../components/Icon.jsx'
import StatCard from '../components/StatCard.jsx'

export default function AdminPage({
  photos,
  favoritesCount,
  onOpenPhoto,
  onDeletePhoto,
  onRenamePhoto,
  onUploadClick,
  onLogout,
}) {
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [editingPhotoId, setEditingPhotoId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [titleError, setTitleError] = useState('')
  const uploadCount = photos.filter((photo) => photo.category === 'My uploads').length
  const categories = [...new Set(photos.map((photo) => photo.category))]
  const categoryCounts = categories.map((name) => ({
    name,
    count: photos.filter((photo) => photo.category === name).length,
  }))
  const filteredPhotos = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return photos.filter((photo) => {
      const matchesCategory = activeFilter === 'All' || photo.category === activeFilter
      const matchesQuery =
        !normalizedQuery ||
        `${photo.title} ${photo.category} ${photo.location}`.toLowerCase().includes(normalizedQuery)
      return matchesCategory && matchesQuery
    })
  }, [activeFilter, photos, query])

  function startEditing(photo) {
    setEditingPhotoId(photo.id)
    setEditingTitle(photo.title)
    setTitleError('')
  }

  async function saveTitle(event, photo) {
    event.preventDefault()
    const title = editingTitle.trim()
    if (!title) {
      setTitleError('Enter a photo name.')
      return
    }

    const saved = await onRenamePhoto(photo.id, title)
    if (!saved) return
    setEditingPhotoId(null)
    setTitleError('')
  }

  return (
    <div className="admin-body">
      <section className="admin-welcome">
        <div>
          <div className="date-line">GALLERY OVERVIEW <span className="date-sparkle">✳</span></div>
          <h1>Admin dashboard<span className="wave">.</span></h1>
          <p>Manage your collection and keep everything in its place.</p>
        </div>
        <div className="admin-welcome-actions">
          <button className="primary-button upload-button" onClick={onUploadClick} aria-label="Add photos" title="Add photos">
            <Icon name="upload" size={17} /> Add photos
          </button>
          <button className="admin-logout-button" onClick={onLogout}>
            <Icon name="logout" size={16} /> Log out
          </button>
          <span className="admin-badge"><Icon name="building" size={15} /> ADMIN VIEW</span>
        </div>
      </section>

      <section className="stats-grid" aria-label="Gallery statistics">
        <StatCard label="Total photos" value={photos.length} detail="Across your gallery" icon="photo" />
        <StatCard label="Collections" value={categories.length} detail="Photo categories" icon="grid" tone="sand" />
        <StatCard label="Favorites" value={favoritesCount} detail="Saved moments" icon="heart" tone="rose" />
        <StatCard label="Your uploads" value={uploadCount} detail="Added by you" icon="upload" tone="blue" />
      </section>

      <div className="admin-panels">
        <section className="admin-panel category-panel">
          <div className="panel-heading">
            <div><span className="section-eyebrow">HOW IT’S ORGANIZED</span><h2>Collections</h2></div>
            <span className="panel-total">{categories.length} TOTAL</span>
          </div>
          {categoryCounts.length ? (
            <div className="category-list">
              {categoryCounts.map((category, index) => (
                <div className="category-row" key={category.name}>
                  <span className={`category-dot category-dot-${index % 4}`} />
                  <span className="category-name">{category.name}</span>
                  <div className="category-bar"><span style={{ width: `${Math.max(8, (category.count / Math.max(photos.length, 1)) * 100)}%` }} /></div>
                  <strong>{category.count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-empty-copy">Add photos to start building collections.</p>
          )}
        </section>

        <section className="admin-panel activity-panel">
          <div className="panel-heading">
            <div><span className="section-eyebrow">YOUR LIBRARY AT A GLANCE</span><h2>Quick notes</h2></div>
            <span className="activity-icon"><Icon name="chart" size={19} /></span>
          </div>
          <div className="activity-note"><span className="note-mark">✳</span><p><strong>{photos.length} memories</strong> are tucked into your gallery.</p></div>
          <div className="activity-note"><span className="note-mark">✳</span><p><strong>{categories.length} collections</strong> help keep things easy to find.</p></div>
          <div className="activity-note"><span className="note-mark">✳</span><p><strong>{favoritesCount} favorites</strong> are close to your heart.</p></div>
        </section>
      </div>

      <section className="admin-panel photo-management">
        <div className="panel-heading management-heading">
          <div><span className="section-eyebrow">YOUR COLLECTION, YOUR CALL</span><h2>Manage photos</h2></div>
          <label className="admin-search"><Icon name="search" size={16} /><input type="search" placeholder="Search photos..." value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        </div>
        <div className="filter-row">
          {['All', ...categories].map((filter) => (
            <button key={filter} className={`filter-chip ${activeFilter === filter ? 'selected' : ''}`} onClick={() => setActiveFilter(filter)}>{filter}</button>
          ))}
          <span className="filtered-count">{filteredPhotos.length} {filteredPhotos.length === 1 ? 'photo' : 'photos'}</span>
        </div>
        {filteredPhotos.length ? (
          <div className="admin-photo-list">
            {filteredPhotos.map((photo) => (
              <article className="admin-photo-row" key={photo.id}>
                <img src={photo.image} alt="" />
                <div className="admin-photo-info">
                  {editingPhotoId === photo.id ? (
                    <>
                      <form className="admin-photo-edit-form" onSubmit={(event) => saveTitle(event, photo)}>
                        <input
                          type="text"
                          aria-label={`Photo name for ${photo.title}`}
                          value={editingTitle}
                          onChange={(event) => setEditingTitle(event.target.value)}
                          autoFocus
                        />
                        <button className="icon-button" type="submit" aria-label="Save photo name" title="Save">
                          <Icon name="check" size={16} />
                        </button>
                        <button
                          className="icon-button"
                          type="button"
                          aria-label="Cancel editing photo name"
                          title="Cancel"
                          onClick={() => {
                            setEditingPhotoId(null)
                            setTitleError('')
                          }}
                        >
                          <Icon name="close" size={16} />
                        </button>
                      </form>
                      {titleError && <span className="admin-photo-edit-error" role="alert">{titleError}</span>}
                    </>
                  ) : (
                    <>
                      <strong>{photo.title}</strong>
                      <span>{photo.location}</span>
                    </>
                  )}
                </div>
                <span className="admin-photo-category">{photo.category}</span>
                <div className="admin-photo-actions">
                  <button className="icon-button" onClick={() => onOpenPhoto(photo)} aria-label={`Preview ${photo.title}`} title="Preview"><Icon name="eye" size={17} /></button>
                  {editingPhotoId !== photo.id && (
                    <button className="icon-button" onClick={() => startEditing(photo)} aria-label={`Edit ${photo.title}`} title="Edit name"><Icon name="edit" size={17} /></button>
                  )}
                  <button className="icon-button delete-action" onClick={() => onDeletePhoto(photo)} aria-label={`Delete ${photo.title}`} title="Delete photo"><Icon name="trash" size={17} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="admin-empty">No photos match that search.</div>
        )}
      </section>
      <footer className="gallery-footer"><span>FOLIO ADMIN</span><span>YOUR GALLERY, BEAUTIFULLY KEPT <span className="footer-sparkle">✳</span></span></footer>
    </div>
  )
}
