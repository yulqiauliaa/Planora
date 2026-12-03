import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, FolderKanban, CheckCircle2, Clock3, Users, Search, SlidersHorizontal } from 'lucide-react'
import { projects, initialTasks } from '../data/mockData'
import ProjectCard from '../components/ProjectCard'
export default function Dashboard(){
 const [query,setQuery]=useState(''); const [category,setCategory]=useState('Semua')
 const categories=['Semua','Design','Development','Branding','Marketing','Research']
 const filtered=useMemo(()=>projects.filter(p=>(category==='Semua'||p.category===category)&&p.name.toLowerCase().includes(query.toLowerCase())),[query,category])
 return <><div className="page-heading"><div><div className="eyebrow">RABU, 3 DESEMBER 2026</div><h1>Daftar Proyek</h1><p className="muted">Pantau semua pekerjaan dan capai tujuan bersama tim.</p></div><Link className="primary-btn" to="/project/new"><Plus size={17}/> Proyek Baru</Link></div>
 <section className="stats-grid"><Stat icon={FolderKanban} label="Total Proyek" value="06" note="+2 dari bulan lalu" tone="lavender"/><Stat icon={CheckCircle2} label="Tugas Selesai" value="42" note="Dari 83 tugas" tone="mint"/><Stat icon={Clock3} label="Dalam Proses" value="18" note="Tetap semangat!" tone="cream"/><Stat icon={Users} label="Anggota Tim" value="04" note="Kolaborasi aktif" tone="bluewash"/></section>
 <div className="section-heading"><div><h2>Proyek kamu <span className="count-pill">{filtered.length}</span></h2><p className="muted">Semua proyek yang sedang kamu kelola.</p></div><div className="project-tools"><label className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari proyek..."/></label><button className="outline-btn" onClick={()=>{setCategory('Semua');setQuery('')}}><SlidersHorizontal size={15}/> Reset</button></div></div>
 <div className="filter-row">{categories.map(c=><button key={c} className={category===c?'filter-chip selected':'filter-chip'} onClick={()=>setCategory(c)}>{c}</button>)}</div>
 <div className="project-grid">{filtered.map(p=><ProjectCard key={p.id} project={p}/>)}</div>
 {filtered.length===0&&<div className="empty-state">Tidak ada proyek yang cocok dengan pencarianmu.</div>}
 <div className="bottom-note"><span className="note-spark">✦</span><div><b>Kerja tim, lebih terarah.</b><p>Ruang kerja yang rapi membantu ide besar jadi nyata. Terus lanjutkan progresmu!</p></div></div>
 </>
}
function Stat({icon:Icon,label,value,note,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18}/></div><span className="stat-label">{label}</span><strong>{value}</strong><small>{note}</small></div>}