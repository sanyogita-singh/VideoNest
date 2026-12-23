import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AuthProvider from './components/AuthProvider'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { NotFound } from './components/States'
import Home from './pages/Home'
import Explore from './pages/Explore'
import VideoDetail from './pages/VideoDetail'
import { Login, Register } from './pages/Auth'
import MyLibrary from './pages/MyLibrary'
import { AdminDashboard, VideoForm } from './pages/Admin'

export default function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="/explore" element={<Explore />} />
      <Route path="/videos/:id" element={<VideoDetail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/my-library" element={<ProtectedRoute><MyLibrary /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute admin><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/videos/new" element={<ProtectedRoute admin><VideoForm /></ProtectedRoute>} />
      <Route path="/admin/videos/:id/edit" element={<ProtectedRoute admin><VideoForm /></ProtectedRoute>} />
      <Route path="/user-login" element={<Navigate to="/login" replace />} />
      <Route path="/admin-login" element={<Navigate to="/login?next=/admin" replace />} />
      <Route path="/user-register" element={<Navigate to="/register" replace />} />
      <Route path="/user-dashboard" element={<Navigate to="/explore" replace />} />
      <Route path="/admin-dashboard" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes></AuthProvider></BrowserRouter>
}
