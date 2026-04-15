import { Route, Routes } from 'react-router-dom';

import HealthCheck from './pages/HealthCheck.jsx';
import Home from './pages/Home.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/health" element={<HealthCheck />} />
    </Routes>
  );
}
