<script setup>
import { ref, computed, onMounted } from 'vue';
import {
  fetchRooms,
  createBooking,
  fetchBookings,
  fetchTickets,
  createTicket,
  updateTicketStatus,
} from './services/api';

const rooms = ref([]);
const bookings = ref([]);
const tickets = ref([]);

const loading = ref(true);
const error = ref('');

// State form booking
const selectedRoomId = ref('');
const userId = ref('');
const checkInDate = ref('');
const durationMonths = ref(1);
const bookingMessage = ref('');
const bookingError = ref('');
const submitting = ref(false);

// State kontrak sewa digital
const activeContract = ref(null);
const bookingsLoading = ref(false);
const bookingsError = ref('');

// State tiket keluhan
const ticketsLoading = ref(false);
const ticketsError = ref('');
const statusFilter = ref('Semua');

const ticketUserId = ref('');
const ticketRoomId = ref('');
const ticketTitle = ref('');
const ticketDescription = ref('');
const ticketSubmitting = ref(false);
const ticketMessage = ref('');
const ticketError = ref('');
const updatingTicketId = ref('');

const filteredTickets = computed(() => {
  if (statusFilter.value === 'Semua') {
    return tickets.value;
  }
  return tickets.value.filter((t) => t.status === statusFilter.value);
});

const formatRupiah = (amount) => `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;

const loadRooms = async () => {
  loading.value = true;
  error.value = '';
  try {
    rooms.value = await fetchRooms();
  } catch (err) {
    error.value = err.message || 'Terjadi kesalahan saat memuat kamar.';
  } finally {
    loading.value = false;
  }
};

const loadBookings = async () => {
  bookingsLoading.value = true;
  bookingsError.value = '';
  try {
    const data = await fetchBookings();
    bookings.value = Array.isArray(data) ? data : [];
    if (!activeContract.value && bookings.value.length > 0) {
      activeContract.value = bookings.value[0];
    } else if (activeContract.value) {
      const updatedActive = bookings.value.find((b) => b.id === activeContract.value.id);
      if (updatedActive) {
        activeContract.value = updatedActive;
      }
    }
  } catch (err) {
    bookingsError.value = err.message || 'Gagal memuat data kontrak/booking.';
  } finally {
    bookingsLoading.value = false;
  }
};

const loadTickets = async () => {
  ticketsLoading.value = true;
  ticketsError.value = '';
  try {
    const data = await fetchTickets();
    tickets.value = Array.isArray(data) ? data : [];
  } catch (err) {
    ticketsError.value = err.message || 'Gagal memuat tiket keluhan.';
  } finally {
    ticketsLoading.value = false;
  }
};

const handleBooking = async () => {
  bookingMessage.value = '';
  bookingError.value = '';
  submitting.value = true;

  try {
    const result = await createBooking({
      roomId: selectedRoomId.value,
      userId: userId.value,
      checkInDate: checkInDate.value,
      durationMonths: Number(durationMonths.value),
    });

    bookingMessage.value = `Booking berhasil! Total harga: ${formatRupiah(
      result.data?.totalPrice
    )}`;

    await Promise.all([loadRooms(), loadBookings()]);

    if (result.data?.id) {
      const created = bookings.value.find((b) => b.id === result.data.id);
      if (created) {
        activeContract.value = created;
      }
    }

    const bookedRoom = rooms.value.find((r) => r.id === selectedRoomId.value);
    if (!bookedRoom || bookedRoom.status !== 'available') {
      selectedRoomId.value = '';
    }
  } catch (err) {
    bookingError.value = err.message || 'Gagal membuat booking.';
  } finally {
    submitting.value = false;
  }
};

const openContract = (booking) => {
  activeContract.value = booking;
};

const printContract = (booking) => {
  if (booking) {
    activeContract.value = booking;
  }
  setTimeout(() => {
    window.print();
  }, 50);
};

const handleCreateTicket = async () => {
  ticketMessage.value = '';
  ticketError.value = '';
  ticketSubmitting.value = true;

  try {
    await createTicket({
      userId: ticketUserId.value,
      roomId: ticketRoomId.value,
      title: ticketTitle.value,
      description: ticketDescription.value,
    });

    ticketMessage.value = 'Tiket keluhan berhasil dibuat dengan status "Baru".';
    ticketTitle.value = '';
    ticketDescription.value = '';
    await loadTickets();
  } catch (err) {
    ticketError.value = err.message || 'Gagal mengirim tiket keluhan.';
  } finally {
    ticketSubmitting.value = false;
  }
};

const handleStatusChange = async (ticketId, newStatus) => {
  ticketError.value = '';
  updatingTicketId.value = ticketId;
  try {
    await updateTicketStatus(ticketId, newStatus);
    await loadTickets();
  } catch (err) {
    ticketError.value = err.message || 'Gagal memperbarui status tiket.';
  } finally {
    updatingTicketId.value = '';
  }
};

onMounted(() => {
  loadRooms();
  loadBookings();
  loadTickets();
});
</script>

<template>
  <main class="container">
    <div class="no-print">
      <h1>Daftar Kamar Buku Kos</h1>

      <p v-if="loading">Memuat data kamar...</p>
      <p v-else-if="error" class="error-text">{{ error }}</p>
      <p v-else-if="rooms.length === 0">Belum ada data kamar.</p>

      <ul v-else class="card-list">
        <li v-for="room in rooms" :key="room.id" class="card">
          <h2 class="card-title">{{ room.title }} (No. {{ room.roomNumber }})</h2>
          <p class="meta"><strong>Harga:</strong> {{ formatRupiah(room.monthlyPrice) }} / bulan</p>
          <p class="meta"><strong>Status:</strong> {{ room.status }}</p>
          <p v-if="room.description" class="desc">{{ room.description }}</p>
        </li>
      </ul>

      <hr class="divider" />

      <section class="card section-box">
        <h2 class="section-title">Form Pemesanan Kamar</h2>

        <form @submit.prevent="handleBooking" class="form-grid">
          <div>
            <label for="room"><strong>Pilih Kamar</strong></label>
            <select id="room" v-model="selectedRoomId" required class="input-field">
              <option value="" disabled>-- Pilih kamar --</option>
              <option
                v-for="room in rooms"
                :key="room.id"
                :value="room.id"
                :disabled="room.status !== 'available'"
              >
                {{ room.title }} (No. {{ room.roomNumber }}) - {{ formatRupiah(room.monthlyPrice) }}/bln [{{ room.status }}]
              </option>
            </select>
          </div>

          <div>
            <label for="userId"><strong>ID Penyewa (userId)</strong></label>
            <input
              id="userId"
              v-model="userId"
              type="text"
              placeholder="Masukkan UUID user dari database"
              required
              class="input-field"
            />
          </div>

          <div>
            <label for="checkInDate"><strong>Tanggal Check-In</strong></label>
            <input id="checkInDate" v-model="checkInDate" type="date" required class="input-field" />
          </div>

          <div>
            <label for="durationMonths"><strong>Durasi (bulan)</strong></label>
            <input
              id="durationMonths"
              v-model.number="durationMonths"
              type="number"
              min="1"
              required
              class="input-field"
            />
          </div>

          <button type="submit" :disabled="submitting" class="btn-primary">
            {{ submitting ? 'Memproses...' : 'Pesan Kamar' }}
          </button>
        </form>

        <p v-if="bookingMessage" class="success-text">{{ bookingMessage }}</p>
        <p v-if="bookingError" class="error-text">{{ bookingError }}</p>
      </section>

      <hr class="divider" />
    </div>

    <!-- KONTRAK SEWA DIGITAL -->
    <section class="card section-box">
      <div class="no-print">
        <h2 class="section-title">Kontrak Sewa Digital</h2>

        <p v-if="bookingsLoading">Memuat data booking & kontrak...</p>
        <p v-else-if="bookingsError" class="error-text">{{ bookingsError }}</p>
        <p v-else-if="bookings.length === 0">Belum ada data booking untuk dibuatkan kontrak.</p>

        <div v-else class="booking-list">
          <div v-for="b in bookings" :key="b.id" class="booking-item">
            <div>
              <strong>{{ b.roomTitle }} (No. {{ b.roomNumber }})</strong>
              <div class="small-meta">
                Penyewa: {{ b.userName || b.userId }} | Check-in: {{ b.checkInDate }} | Durasi: {{ b.durationMonths }} bln | Status: {{ b.status }}
              </div>
            </div>
            <div class="booking-actions">
              <button type="button" class="btn-secondary" @click="openContract(b)">
                Lihat Kontrak
              </button>
              <button type="button" class="btn-primary" @click="printContract(b)">
                Cetak Kontrak
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeContract" class="contract-sheet">
        <div class="contract-header">
          <div>
            <p class="contract-code">DOKUMEN RESMI • BUKU KOS</p>
            <h3 class="contract-heading">SURAT PERJANJIAN SEWA KAMAR KOS</h3>
          </div>
          <button type="button" class="btn-primary no-print" @click="printContract(activeContract)">
            Cetak Dokumen Ini
          </button>
        </div>

        <p class="contract-body">
          Pada hari ini, perjanjian sewa-menyewa kamar kos dibuat dan disepakati antara pihak pengelola
          <strong>Buku Kos</strong> dengan penyewa berikut:
        </p>

        <table class="contract-table">
          <tbody>
            <tr>
              <th>ID Booking</th>
              <td>{{ activeContract.id }}</td>
            </tr>
            <tr>
              <th>Nama Penyewa</th>
              <td>{{ activeContract.userName || '-' }} ({{ activeContract.userId }})</td>
            </tr>
            <tr>
              <th>Email Penyewa</th>
              <td>{{ activeContract.userEmail || '-' }}</td>
            </tr>
            <tr>
              <th>Kamar Disewa</th>
              <td>{{ activeContract.roomTitle || '-' }} — No. {{ activeContract.roomNumber || '-' }}</td>
            </tr>
            <tr>
              <th>Tanggal Mulai (Check-In)</th>
              <td>{{ activeContract.checkInDate }}</td>
            </tr>
            <tr>
              <th>Durasi Sewa</th>
              <td>{{ activeContract.durationMonths }} bulan</td>
            </tr>
            <tr>
              <th>Tarif Bulanan</th>
              <td>{{ formatRupiah(activeContract.monthlyPrice) }} / bulan</td>
            </tr>
            <tr>
              <th>Total Biaya Sewa</th>
              <td><strong>{{ formatRupiah(activeContract.totalPrice) }}</strong></td>
            </tr>
            <tr>
              <th>Status Pemesanan</th>
              <td>{{ activeContract.status }}</td>
            </tr>
          </tbody>
        </table>

        <p class="contract-terms">
          Penyewa berkewajiban menjaga kebersihan, ketertiban, serta fasilitas kamar selama masa sewa
          berlangsung sesuai ketentuan yang berlaku di Buku Kos.
        </p>

        <div class="signature-grid">
          <div class="signature-box">
            <p>Pihak Pengelola</p>
            <div class="signature-line">Buku Kos</div>
          </div>
          <div class="signature-box">
            <p>Pihak Penyewa</p>
            <div class="signature-line">{{ activeContract.userName || 'Penyewa' }}</div>
          </div>
        </div>
      </div>
    </section>

    <hr class="divider no-print" />

    <!-- SISTEM TIKET KELUHAN -->
    <section class="card section-box no-print">
      <h2 class="section-title">Sistem Tiket Keluhan</h2>

      <form @submit.prevent="handleCreateTicket" class="form-grid">
        <div>
          <label for="ticketUserId"><strong>ID Pelapor (userId)</strong></label>
          <input
            id="ticketUserId"
            v-model="ticketUserId"
            type="text"
            placeholder="Masukkan UUID user"
            required
            class="input-field"
          />
        </div>

        <div>
          <label for="ticketRoomId"><strong>Pilih Kamar</strong></label>
          <select id="ticketRoomId" v-model="ticketRoomId" required class="input-field">
            <option value="" disabled>-- Pilih kamar --</option>
            <option v-for="room in rooms" :key="room.id" :value="room.id">
              {{ room.title }} (No. {{ room.roomNumber }})
            </option>
          </select>
        </div>

        <div>
          <label for="ticketTitle"><strong>Judul Keluhan</strong></label>
          <input
            id="ticketTitle"
            v-model="ticketTitle"
            type="text"
            placeholder="Contoh: AC kamar kurang dingin / Keran bocor"
            required
            class="input-field"
          />
        </div>

        <div>
          <label for="ticketDescription"><strong>Deskripsi Keluhan</strong></label>
          <textarea
            id="ticketDescription"
            v-model="ticketDescription"
            rows="3"
            placeholder="Jelaskan detail keluhan..."
            required
            class="input-field"
          ></textarea>
        </div>

        <button type="submit" :disabled="ticketSubmitting" class="btn-primary">
          {{ ticketSubmitting ? 'Mengirim...' : 'Kirim Tiket Keluhan' }}
        </button>
      </form>

      <p v-if="ticketMessage" class="success-text">{{ ticketMessage }}</p>
      <p v-if="ticketError" class="error-text">{{ ticketError }}</p>

      <div class="filter-bar">
        <span><strong>Filter Status:</strong></span>
        <button
          v-for="status in ['Semua', 'Baru', 'Diproses', 'Selesai']"
          :key="status"
          type="button"
          class="filter-btn"
          :class="{ active: statusFilter === status }"
          @click="statusFilter = status"
        >
          {{ status }}
        </button>
      </div>

      <p v-if="ticketsLoading">Memuat tiket keluhan...</p>
      <p v-else-if="ticketsError" class="error-text">{{ ticketsError }}</p>
      <p v-else-if="filteredTickets.length === 0">Tidak ada tiket untuk filter "{{ statusFilter }}".</p>

      <ul v-else class="card-list">
        <li v-for="ticket in filteredTickets" :key="ticket.id" class="card">
          <div class="ticket-top">
            <div>
              <h3 class="card-title">{{ ticket.title }}</h3>
              <p class="small-meta">
                Kamar: {{ ticket.roomTitle }} (No. {{ ticket.roomNumber }}) • Pelapor: {{ ticket.userName || ticket.userId }}
              </p>
            </div>
            <span class="status-badge" :data-status="ticket.status">{{ ticket.status }}</span>
          </div>

          <p class="desc">{{ ticket.description }}</p>

          <div class="ticket-actions">
            <label :for="`status-${ticket.id}`"><strong>Ubah Status:</strong></label>
            <select
              :id="`status-${ticket.id}`"
              :value="ticket.status"
              :disabled="updatingTicketId === ticket.id"
              class="status-select"
              @change="handleStatusChange(ticket.id, $event.target.value)"
            >
              <option value="Baru">Baru</option>
              <option value="Diproses">Diproses</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.container {
  max-width: 860px;
  margin: 2rem auto;
  font-family: sans-serif;
  padding: 0 1rem;
}

.card-list {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 1rem;
  margin-top: 1rem;
}

.card {
  border: 1px solid #d0d5dd;
  border-radius: 8px;
  padding: 1rem;
}

.section-box {
  padding: 1.5rem;
}

.card-title,
.section-title {
  margin-top: 0;
  margin-bottom: 0.5rem;
}

.meta {
  margin: 0.25rem 0;
}

.desc {
  margin: 0.5rem 0 0;
  color: #475467;
}

.small-meta {
  font-size: 0.9rem;
  color: #475467;
  margin-top: 0.25rem;
}

.divider {
  margin: 2rem 0;
  border: 0;
  border-top: 1px solid #d0d5dd;
}

.form-grid {
  display: grid;
  gap: 1rem;
}

.input-field {
  width: 100%;
  padding: 0.5rem;
  margin-top: 0.25rem;
  box-sizing: border-box;
}

.btn-primary {
  padding: 0.6rem 1rem;
  font-weight: bold;
  cursor: pointer;
}

.btn-secondary {
  padding: 0.6rem 0.9rem;
  cursor: pointer;
}

.success-text {
  color: #15803d;
  font-weight: bold;
  margin-top: 1rem;
}

.error-text {
  color: #d92d20;
  font-weight: bold;
  margin-top: 1rem;
}

.booking-list {
  display: grid;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.booking-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  border: 1px solid #e4e7ec;
  border-radius: 6px;
  padding: 0.75rem 1rem;
}

.booking-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.contract-sheet {
  border: 1px solid #98a2b3;
  border-radius: 8px;
  padding: 1.5rem;
  margin-top: 1rem;
  background: #fcfcfd;
}

.contract-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  border-bottom: 1px solid #d0d5dd;
  padding-bottom: 0.75rem;
  margin-bottom: 1rem;
}

.contract-code {
  margin: 0;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: #475467;
}

.contract-heading {
  margin: 0.25rem 0 0;
}

.contract-table {
  width: 100%;
  border-collapse: collapse;
  margin: 1rem 0;
}

.contract-table th,
.contract-table td {
  border: 1px solid #d0d5dd;
  padding: 0.5rem 0.75rem;
  text-align: left;
}

.contract-table th {
  width: 35%;
  background: #f9fafb;
}

.contract-terms {
  color: #344054;
  line-height: 1.5;
}

.signature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2rem;
  margin-top: 2rem;
  text-align: center;
}

.signature-line {
  margin-top: 3.5rem;
  border-top: 1px solid #344054;
  padding-top: 0.4rem;
  font-weight: bold;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 1.5rem;
}

.filter-btn {
  padding: 0.4rem 0.8rem;
  border: 1px solid #d0d5dd;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
}

.filter-btn.active {
  font-weight: bold;
  border-color: #1d2939;
}

.ticket-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.status-badge {
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: bold;
  border: 1px solid #d0d5dd;
}

.ticket-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.status-select {
  padding: 0.35rem 0.5rem;
}

@media print {
  .no-print {
    display: none !important;
  }

  .container {
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .card.section-box {
    border: none;
    padding: 0;
  }

  .contract-sheet {
    border: none;
    margin-top: 0;
    padding: 0;
    background: #fff;
  }
}
</style>