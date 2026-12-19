<script setup>
import { ref, onMounted } from 'vue';
import { fetchRooms, createBooking } from './services/api';

const rooms = ref([]);
const loading = ref(true);
const error = ref('');


const selectedRoomId = ref('');
const userId = ref('');
const checkInDate = ref('');
const durationMonths = ref(1);
const bookingMessage = ref('');
const bookingError = ref('');
const submitting = ref(false);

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

    bookingMessage.value = `Booking berhasil! Total harga: Rp ${Number(
      result.data?.totalPrice || 0
    ).toLocaleString('id-ID')}`;

    
    await loadRooms();

    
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

onMounted(() => {
  loadRooms();
});
</script>

<template>
  <main style="max-width: 800px; margin: 2rem auto; font-family: sans-serif; padding: 0 1rem;">
    <h1>Daftar Kamar Buku Kos</h1>

    <p v-if="loading">Memuat data kamar...</p>
    <p v-else-if="error" style="color: #d92d20;">{{ error }}</p>
    <p v-else-if="rooms.length === 0">Belum ada data kamar.</p>

    <ul v-else style="list-style: none; padding: 0; display: grid; gap: 1rem;">
      <li
        v-for="room in rooms"
        :key="room.id"
        style="border: 1px solid #d0d5dd; border-radius: 8px; padding: 1rem;"
      >
        <h2 style="margin: 0 0 0.5rem;">
          {{ room.title }} (No. {{ room.roomNumber }})
        </h2>
        <p style="margin: 0.25rem 0;">
          <strong>Harga:</strong> Rp {{ Number(room.monthlyPrice).toLocaleString('id-ID') }} / bulan
        </p>
        <p style="margin: 0.25rem 0;">
          <strong>Status:</strong> {{ room.status }}
        </p>
        <p v-if="room.description" style="margin: 0.25rem 0; color: #475467;">
          {{ room.description }}
        </p>
      </li>
    </ul>

    <hr style="margin: 2rem 0; border: 0; border-top: 1px solid #d0d5dd;" />

    <section style="border: 1px solid #d0d5dd; border-radius: 8px; padding: 1.5rem;">
      <h2 style="margin-top: 0;">Form Pemesanan Kamar</h2>

      <form @submit.prevent="handleBooking" style="display: grid; gap: 1rem;">
        <div>
          <label for="room"><strong>Pilih Kamar</strong></label><br />
          <select
            id="room"
            v-model="selectedRoomId"
            required
            style="width: 100%; padding: 0.5rem; margin-top: 0.25rem;"
          >
            <option value="" disabled>-- Pilih kamar --</option>
            <option
              v-for="room in rooms"
              :key="room.id"
              :value="room.id"
              :disabled="room.status !== 'available'"
            >
              {{ room.title }} (No. {{ room.roomNumber }}) - Rp {{ Number(room.monthlyPrice).toLocaleString('id-ID') }}/bln [{{ room.status }}]
            </option>
          </select>
        </div>

        <div>
          <label for="userId"><strong>ID Penyewa (userId)</strong></label><br />
          <input
            id="userId"
            v-model="userId"
            type="text"
            placeholder="Masukkan UUID user dari database"
            required
            style="width: 100%; padding: 0.5rem; margin-top: 0.25rem; box-sizing: border-box;"
          />
        </div>

        <div>
          <label for="checkInDate"><strong>Tanggal Check-In</strong></label><br />
          <input
            id="checkInDate"
            v-model="checkInDate"
            type="date"
            required
            style="width: 100%; padding: 0.5rem; margin-top: 0.25rem; box-sizing: border-box;"
          />
        </div>

        <div>
          <label for="durationMonths"><strong>Durasi (bulan)</strong></label><br />
          <input
            id="durationMonths"
            v-model.number="durationMonths"
            type="number"
            min="1"
            required
            style="width: 100%; padding: 0.5rem; margin-top: 0.25rem; box-sizing: border-box;"
          />
        </div>

        <button
          type="submit"
          :disabled="submitting"
          style="padding: 0.75rem; font-weight: bold; cursor: pointer;"
        >
          {{ submitting ? 'Memproses...' : 'Pesan Kamar' }}
        </button>
      </form>

      <p v-if="bookingMessage" style="color: #15803d; font-weight: bold; margin-top: 1rem;">
        {{ bookingMessage }}
      </p>
      <p v-if="bookingError" style="color: #d92d20; font-weight: bold; margin-top: 1rem;">
        {{ bookingError }}
      </p>
    </section>
  </main>
</template>