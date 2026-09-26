import { create } from "zustand"

export type NotifType = "deadline" | "unlocked" | "passed" | "failed" | "alert" | "trophy" | "announcement" | "event" | "track_request"

export type Notif = {
  id: string
  type: NotifType
  title: string
  message: string | null
  link: string | null
  readAt: string | null
  createdAt: string
}

type User = {
  id: string
  email: string
  name?: string | null
  role?: string
}

type AppState = {
  user: User | null
  notifications: Notif[]
  notificationsLoaded: boolean
  setUser: (user: User | null) => void
  setNotifications: (notifications: Notif[]) => void
  markAllRead: () => void
  clearUser: () => void
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  notifications: [],
  notificationsLoaded: false,
  setUser: (user) => set({ user }),
  setNotifications: (notifications) =>
    set({ notifications, notificationsLoaded: true }),
  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({
        ...n,
        readAt: n.readAt ?? new Date().toISOString(),
      })),
    })),
  clearUser: () =>
    set({ user: null, notifications: [], notificationsLoaded: false }),
}))
