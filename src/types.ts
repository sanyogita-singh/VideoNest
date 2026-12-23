export interface User {
  id: string
  username: string
  name: string
  email: string
  role: 'student' | 'admin'
}
export interface Category {
  id: string
  name: string
  description: string
  video_count: number
}
export type Level = 'Beginner' | 'Intermediate' | 'Advanced'
export interface Video {
  id: string
  title: string
  description: string
  category_id: string
  category_name: string
  youtube_id: string
  youtube_url: string
  level: Level
  creator: string
  created_at: string
}
export interface VideoPage {
  results: Video[]
  count: number
  page: number
  page_size: number
}
export interface VideoInput {
  title: string
  description: string
  category_id: string
  youtube_url: string
  level: Level
  creator: string
}
export interface AdminStats {
  videos: number
  categories: number
  students: number
}
