import { Link } from 'react-router-dom'

interface BrandProps {
  to?: string
}

export default function Brand({ to = '/' }: BrandProps) {
  return (
    <Link to={to} aria-label="Planora" className="inline-flex items-center gap-2.5 select-none">
      <img src="/planora-monogram.png" alt="" className="h-8 w-8 rounded-lg" />
      <span className="text-[19px] font-bold tracking-tight text-neutral-950">planora</span>
    </Link>
  )
}
