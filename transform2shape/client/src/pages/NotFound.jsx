import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container notfound">
      <div>
        <h1 className="grad-text">404</h1>
        <p className="muted" style={{ margin: '10px 0 26px' }}>This dimension doesn't exist - yet.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
    </div>
  );
}
