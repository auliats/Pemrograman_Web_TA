import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// 1. Tabel Users (penyewa & pemilik/admin kos)
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('tenant'), // 'tenant' | 'owner'
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

// 2. Tabel Rooms (kamar kos)
export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  roomNumber: text('room_number').notNull().unique(),
  title: text('title').notNull(),
  monthlyPrice: integer('monthly_price').notNull(),
  status: text('status').notNull().default('available'), // 'available' | 'booked'
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

// 3. Tabel Bookings (pemesanan kamar oleh user)
export const bookings = sqliteTable('bookings', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  checkInDate: text('check_in_date').notNull(),
  durationMonths: integer('duration_months').notNull().default(1),
  totalPrice: integer('total_price').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'confirmed' | 'cancelled'
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

// 4. Tabel Tickets (tiket keluhan kerusakan kamar)
export const tickets = sqliteTable('tickets', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('Baru'), // 'Baru' | 'Diproses' | 'Selesai'
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});