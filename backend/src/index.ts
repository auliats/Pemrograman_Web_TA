import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { drizzle } from 'drizzle-orm/d1';
import { eq } from 'drizzle-orm';
import { users, rooms, bookings, tickets } from './db/schema';

type Bindings = {
  buku_kos_db: D1Database;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('/*', cors());

app.get('/', (c) => {
  return c.text('API Buku Kos berjalan!');
});

app.get('/rooms', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const allRooms = await db.select().from(rooms);
  return c.json({ data: allRooms });
});

app.post('/rooms', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const body = await c.req.json<{
    roomNumber: string;
    title: string;
    monthlyPrice: number;
    status?: string;
    description?: string;
  }>();

  if (!body.roomNumber || !body.title || typeof body.monthlyPrice !== 'number') {
    return c.json(
      { error: 'roomNumber, title, dan monthlyPrice (angka) wajib diisi' },
      400
    );
  }

  const newRoom = {
    id: crypto.randomUUID(),
    roomNumber: body.roomNumber,
    title: body.title,
    monthlyPrice: body.monthlyPrice,
    status: body.status ?? 'available',
    description: body.description ?? null,
    createdAt: new Date(),
  };

  await db.insert(rooms).values(newRoom);
  return c.json({ data: newRoom }, 201);
});

app.get('/rooms/:id', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const id = c.req.param('id');

  const [room] = await db.select().from(rooms).where(eq(rooms.id, id));
  if (!room) {
    return c.json({ error: 'Kamar tidak ditemukan' }, 404);
  }

  return c.json({ data: room });
});

app.patch('/rooms/:id', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const id = c.req.param('id');
  const body = await c.req.json<{
    roomNumber?: string;
    title?: string;
    monthlyPrice?: number;
    status?: string;
    description?: string | null;
  }>();

  const [existing] = await db.select().from(rooms).where(eq(rooms.id, id));
  if (!existing) {
    return c.json({ error: 'Kamar tidak ditemukan' }, 404);
  }

  const [updated] = await db
    .update(rooms)
    .set({
      ...(body.roomNumber !== undefined ? { roomNumber: body.roomNumber } : {}),
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.monthlyPrice !== undefined ? { monthlyPrice: body.monthlyPrice } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
    })
    .where(eq(rooms.id, id))
    .returning();

  return c.json({ data: updated });
});

app.delete('/rooms/:id', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const id = c.req.param('id');

  const [deleted] = await db
    .delete(rooms)
    .where(eq(rooms.id, id))
    .returning();

  if (!deleted) {
    return c.json({ error: 'Kamar tidak ditemukan' }, 404);
  }

  return c.json({ message: 'Kamar berhasil dihapus', data: deleted });
});

// --- ENDPOINT USERS ---

// Ambil semua users (tanpa passwordHash)
app.get('/users', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const allUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users);

  return c.json({ data: allUsers });
});

// Buat user baru
app.post('/users', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const body = await c.req.json<{
    name: string;
    email: string;
    password: string;
    role?: 'tenant' | 'owner';
  }>();

  if (!body.name || !body.email || !body.password) {
    return c.json({ error: 'name, email, dan password wajib diisi' }, 400);
  }

  const newUser = {
    id: crypto.randomUUID(),
    name: body.name,
    email: body.email.trim().toLowerCase(),
    passwordHash: body.password,
    role: body.role ?? 'tenant',
    createdAt: new Date(),
  };

  await db.insert(users).values(newUser);

  return c.json(
    {
      data: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        createdAt: newUser.createdAt,
      },
    },
    201
  );
});

// --- ENDPOINT BOOKINGS ---

// Ambil semua bookings beserta data penghuni & kamar
app.get('/bookings', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const rows = await db
    .select({
      id: bookings.id,
      userId: bookings.userId,
      roomId: bookings.roomId,
      checkInDate: bookings.checkInDate,
      durationMonths: bookings.durationMonths,
      totalPrice: bookings.totalPrice,
      status: bookings.status,
      createdAt: bookings.createdAt,
      userName: users.name,
      userEmail: users.email,
      roomNumber: rooms.roomNumber,
      roomTitle: rooms.title,
      monthlyPrice: rooms.monthlyPrice,
    })
    .from(bookings)
    .innerJoin(users, eq(bookings.userId, users.id))
    .innerJoin(rooms, eq(bookings.roomId, rooms.id));

  return c.json({ data: rows });
});

// Buat booking baru + otomatis hitung totalPrice
app.post('/bookings', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const body = await c.req.json<{
    userId: string;
    roomId: string;
    checkInDate: string;
    durationMonths?: number;
  }>();

  if (!body.userId || !body.roomId || !body.checkInDate) {
    return c.json(
      { error: 'userId, roomId, dan checkInDate wajib diisi' },
      400
    );
  }

  const [user] = await db.select().from(users).where(eq(users.id, body.userId));
  if (!user) {
    return c.json({ error: 'User tidak ditemukan' }, 404);
  }

  const [room] = await db.select().from(rooms).where(eq(rooms.id, body.roomId));
  if (!room) {
    return c.json({ error: 'Kamar tidak ditemukan' }, 404);
  }

  const duration =
    body.durationMonths && body.durationMonths > 0 ? body.durationMonths : 1;
  const totalPrice = room.monthlyPrice * duration;

  const newBooking = {
    id: crypto.randomUUID(),
    userId: body.userId,
    roomId: body.roomId,
    checkInDate: body.checkInDate,
    durationMonths: duration,
    totalPrice,
    status: 'pending',
    createdAt: new Date(),
  };

  await db.insert(bookings).values(newBooking);
  return c.json({ data: newBooking }, 201);
});

// Update status booking + sinkronkan status kamar
app.patch('/bookings/:id', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const id = c.req.param('id');
  const body = await c.req.json<{
    status?: 'pending' | 'confirmed' | 'cancelled';
    durationMonths?: number;
  }>();

  const [existing] = await db.select().from(bookings).where(eq(bookings.id, id));
  if (!existing) {
    return c.json({ error: 'Booking tidak ditemukan' }, 404);
  }

  const [room] = await db.select().from(rooms).where(eq(rooms.id, existing.roomId));
  const nextDuration =
    body.durationMonths && body.durationMonths > 0
      ? body.durationMonths
      : existing.durationMonths;
  const nextTotalPrice = room ? room.monthlyPrice * nextDuration : existing.totalPrice;
  const nextStatus = body.status ?? existing.status;

  const [updated] = await db
    .update(bookings)
    .set({
      status: nextStatus,
      durationMonths: nextDuration,
      totalPrice: nextTotalPrice,
    })
    .where(eq(bookings.id, id))
    .returning();

  if (room && nextStatus === 'confirmed') {
    await db.update(rooms).set({ status: 'booked' }).where(eq(rooms.id, room.id));
  } else if (room && nextStatus === 'cancelled') {
    await db.update(rooms).set({ status: 'available' }).where(eq(rooms.id, room.id));
  }

  return c.json({ data: updated });
});

// --- ENDPOINT TICKETS ---

// Ambil semua tiket keluhan beserta info kamar & pelapor
app.get('/tickets', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const rows = await db
    .select({
      id: tickets.id,
      userId: tickets.userId,
      roomId: tickets.roomId,
      title: tickets.title,
      description: tickets.description,
      status: tickets.status,
      createdAt: tickets.createdAt,
      userName: users.name,
      roomNumber: rooms.roomNumber,
      roomTitle: rooms.title,
    })
    .from(tickets)
    .innerJoin(users, eq(tickets.userId, users.id))
    .innerJoin(rooms, eq(tickets.roomId, rooms.id));

  return c.json({ data: rows });
});

// Buat tiket keluhan baru (status awal otomatis 'Baru')
app.post('/tickets', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const body = await c.req.json<{
    userId: string;
    roomId: string;
    title: string;
    description: string;
  }>();

  if (!body.userId || !body.roomId || !body.title?.trim() || !body.description?.trim()) {
    return c.json(
      { error: 'userId, roomId, title, dan description wajib diisi' },
      400
    );
  }

  const [user] = await db.select().from(users).where(eq(users.id, body.userId));
  if (!user) {
    return c.json({ error: 'User tidak ditemukan' }, 404);
  }

  const [room] = await db.select().from(rooms).where(eq(rooms.id, body.roomId));
  if (!room) {
    return c.json({ error: 'Kamar tidak ditemukan' }, 404);
  }

  const newTicket = {
    id: crypto.randomUUID(),
    userId: body.userId,
    roomId: body.roomId,
    title: body.title.trim(),
    description: body.description.trim(),
    status: 'Baru',
    createdAt: new Date(),
  };

  await db.insert(tickets).values(newTicket);
  return c.json({ data: newTicket }, 201);
});

// Perbarui status tiket keluhan ('Baru' | 'Diproses' | 'Selesai')
app.patch('/tickets/:id', async (c) => {
  const db = drizzle(c.env.buku_kos_db);
  const id = c.req.param('id');
  const body = await c.req.json<{ status?: string }>();
  const allowedStatuses = ['Baru', 'Diproses', 'Selesai'];

  if (!body.status || !allowedStatuses.includes(body.status)) {
    return c.json(
      { error: "Status harus salah satu dari: 'Baru', 'Diproses', 'Selesai'" },
      400
    );
  }

  const [existing] = await db.select().from(tickets).where(eq(tickets.id, id));
  if (!existing) {
    return c.json({ error: 'Tiket tidak ditemukan' }, 404);
  }

  const [updated] = await db
    .update(tickets)
    .set({ status: body.status })
    .where(eq(tickets.id, id))
    .returning();

  return c.json({ data: updated });
});

export default app;