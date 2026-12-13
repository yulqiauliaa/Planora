import { Link } from 'react-router-dom'

interface BrandProps {
  to?: string
}

export default function Brand({ to = '/' }: BrandProps) {
  return (
    <Link to={to} className="brand" aria-label="Planora">
      <img className="brand-mark-image" src="/planora-monogram.png" alt="" />
      <span>planora</span>
    </Link>
  )
}
