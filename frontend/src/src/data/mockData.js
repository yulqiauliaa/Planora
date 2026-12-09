export const projects = [
  { id: 1, name: 'Redesign Website', desc: 'Penyegaran tampilan website perusahaan', category: 'Design', progress: 75, tasks: 12, done: 9, due: '10 Des 2026', color: 'purple', members: ['MD','A1','A2'] },
  { id: 2, name: 'Aplikasi Mobile', desc: 'Pengembangan aplikasi mobile untuk pengguna', category: 'Development', progress: 48, tasks: 21, done: 10, due: '18 Des 2026', color: 'green', members: ['MD','A3','A1'] },
  { id: 3, name: 'Brand Identity', desc: 'Membangun identitas visual brand', category: 'Branding', progress: 90, tasks: 10, done: 9, due: '08 Des 2026', color: 'yellow', members: ['A2','A3'] },
  { id: 4, name: 'Kampanye Digital', desc: 'Perencanaan konten dan kampanye digital', category: 'Marketing', progress: 32, tasks: 16, done: 5, due: '22 Des 2026', color: 'blue', members: ['MD','A2','A1'] },
  { id: 5, name: 'Company Profile', desc: 'Website profil dan informasi perusahaan', category: 'Development', progress: 61, tasks: 13, done: 8, due: '15 Des 2026', color: 'pink', members: ['A3','A1'] },
  { id: 6, name: 'Riset Pengguna', desc: 'Riset kebutuhan dan pengalaman pengguna', category: 'Research', progress: 55, tasks: 11, done: 6, due: '20 Des 2026', color: 'orange', members: ['MD','A2'] }
]
export const initialTasks = [
  { id: 1, title: 'Finalisasi desain homepage', project: 'Redesign Website', status: 'DONE', priority: 'HIGH', due: '04 Des 2026', assignee: 'Manajer Demo' },
  { id: 2, title: 'Membuat wireframe halaman produk', project: 'Redesign Website', status: 'IN_PROGRESS', priority: 'MEDIUM', due: '06 Des 2026', assignee: 'Anggota Demo 1' },
  { id: 3, title: 'Review komponen navigasi', project: 'Aplikasi Mobile', status: 'IN_PROGRESS', priority: 'HIGH', due: '07 Des 2026', assignee: 'Anggota Demo 2' },
  { id: 4, title: 'Menyiapkan aset ilustrasi', project: 'Brand Identity', status: 'TODO', priority: 'LOW', due: '09 Des 2026', assignee: 'Anggota Demo 3' },
  { id: 5, title: 'Menyusun kalender konten', project: 'Kampanye Digital', status: 'IN_PROGRESS', priority: 'MEDIUM', due: '10 Des 2026', assignee: 'Manajer Demo' },
  { id: 6, title: 'Uji coba tampilan mobile', project: 'Company Profile', status: 'TODO', priority: 'MEDIUM', due: '12 Des 2026', assignee: 'Anggota Demo 1' }
]
export const members = [
  { name: 'Manajer Demo', role: 'PROJECT_MANAGER', email: 'manager@example.test', initials: 'MD' },
  { name: 'Anggota Demo 1', role: 'TEAM_MEMBER', email: 'anggota1@example.test', initials: 'A1' },
  { name: 'Anggota Demo 2', role: 'TEAM_MEMBER', email: 'anggota2@example.test', initials: 'A2' },
  { name: 'Anggota Demo 3', role: 'TEAM_MEMBER', email: 'anggota3@example.test', initials: 'A3' }
]