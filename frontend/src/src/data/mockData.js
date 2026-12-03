export const projects = [
  { id: 1, name: 'Redesign Website', desc: 'Penyegaran tampilan website perusahaan', category: 'Design', progress: 75, tasks: 12, done: 9, due: '10 Des 2026', color: 'purple', members: ['SA','RA','DN'] },
  { id: 2, name: 'Aplikasi Mobile', desc: 'Pengembangan aplikasi mobile untuk pengguna', category: 'Development', progress: 48, tasks: 21, done: 10, due: '18 Des 2026', color: 'green', members: ['SA','FA','RA'] },
  { id: 3, name: 'Brand Identity', desc: 'Membangun identitas visual brand', category: 'Branding', progress: 90, tasks: 10, done: 9, due: '08 Des 2026', color: 'yellow', members: ['DN','FA'] },
  { id: 4, name: 'Kampanye Digital', desc: 'Perencanaan konten dan kampanye digital', category: 'Marketing', progress: 32, tasks: 16, done: 5, due: '22 Des 2026', color: 'blue', members: ['SA','DN','RA'] },
  { id: 5, name: 'Company Profile', desc: 'Website profil dan informasi perusahaan', category: 'Development', progress: 61, tasks: 13, done: 8, due: '15 Des 2026', color: 'pink', members: ['FA','RA'] },
  { id: 6, name: 'Riset Pengguna', desc: 'Riset kebutuhan dan pengalaman pengguna', category: 'Research', progress: 55, tasks: 11, done: 6, due: '20 Des 2026', color: 'orange', members: ['SA','DN'] }
]
export const initialTasks = [
  { id: 1, title: 'Finalisasi desain homepage', project: 'Redesign Website', status: 'Selesai', priority: 'Tinggi', due: '04 Des 2026', assignee: 'Suci' },
  { id: 2, title: 'Membuat wireframe halaman produk', project: 'Redesign Website', status: 'Dikerjakan', priority: 'Sedang', due: '06 Des 2026', assignee: 'Rani' },
  { id: 3, title: 'Review komponen navigasi', project: 'Aplikasi Mobile', status: 'Review', priority: 'Tinggi', due: '07 Des 2026', assignee: 'Dina' },
  { id: 4, title: 'Menyiapkan aset ilustrasi', project: 'Brand Identity', status: 'Belum mulai', priority: 'Rendah', due: '09 Des 2026', assignee: 'Fajar' },
  { id: 5, title: 'Menyusun kalender konten', project: 'Kampanye Digital', status: 'Dikerjakan', priority: 'Sedang', due: '10 Des 2026', assignee: 'Suci' },
  { id: 6, title: 'Uji coba tampilan mobile', project: 'Company Profile', status: 'Belum mulai', priority: 'Sedang', due: '12 Des 2026', assignee: 'Rani' }
]
export const members = [
  { name: 'Suci Ramadhani', role: 'Project Manager', email: 'suci@planora.id', initials: 'SR' },
  { name: 'Rani Amelia', role: 'UI/UX Designer', email: 'rani@planora.id', initials: 'RA' },
  { name: 'Dina Nurhaliza', role: 'Product Designer', email: 'dina@planora.id', initials: 'DN' },
  { name: 'Fajar Akbar', role: 'Developer', email: 'fajar@planora.id', initials: 'FA' }
]