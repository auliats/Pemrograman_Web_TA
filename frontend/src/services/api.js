const API_BASE_URL = 'http://127.0.0.1:8787';

export async function fetchRooms() {
  const response = await fetch(`${API_BASE_URL}/rooms`);
  if (!response.ok) {
    throw new Error('Gagal mengambil data kamar');
  }
  const result = await response.json();
  return result.data;
}

export async function fetchBookings() {
  const response = await fetch(`${API_BASE_URL}/bookings`);
  if (!response.ok) {
    throw new Error('Gagal mengambil data booking');
  }
  const result = await response.json();
  return result.data;
}

export async function createBooking(payload) {
  const response = await fetch(`${API_BASE_URL}/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'Gagal membuat booking');
  }
  return result;
}