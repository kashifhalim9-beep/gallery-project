import Icon from './Icon.jsx'

export default function PhotoCard({ photo, isFavorite, onOpen, onToggleFavorite }) {
  return (
    <article className={`photo-card ${photo.size || ''}`}>
      <button className="photo-open" onClick={() => onOpen(photo)} aria-label={`View ${photo.title}`}>
        <img src={photo.image} alt={photo.title} />
        <span className="photo-gradient" />
        <span className="photo-info">
          <span className="photo-category">{photo.category}</span>
          <strong>{photo.title}</strong>
          <span className="photo-location">{photo.location}</span>
        </span>
      </button>
      <button
        className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
        onClick={() => onToggleFavorite(photo.id)}
        aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        aria-pressed={isFavorite}
      >
        <Icon name="heart" size={17} />
      </button>
    </article>
  )
}
