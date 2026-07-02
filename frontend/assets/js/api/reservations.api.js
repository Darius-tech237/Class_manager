import { request } from './client.js';

export async function createReservation(data) {
  return request('reservations/index.php', {
    method: 'POST',
    form: data,
    auth: true,
  });
}
