import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Home } from './pages/Home'
import { Leader } from './pages/Leader'
import { Member } from './pages/Member'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/vodja" element={<Leader />} />
        <Route path="/s/:code" element={<Member />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}
