import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Home } from './pages/Home'
import { Leader, LeaderOnly } from './pages/Leader'
import { SongEdit } from './pages/SongEdit'
import { Songs } from './pages/Songs'
import { Member } from './pages/Member'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/vodja" element={<Leader />} />
        <Route path="/vodja/pjesme" element={<LeaderOnly render={() => <Songs />} />} />
        <Route path="/vodja/pjesme/:id" element={<LeaderOnly render={() => <SongEdit />} />} />
        <Route path="/s/:code" element={<Member />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}
