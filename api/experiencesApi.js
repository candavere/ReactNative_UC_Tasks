import axios from 'axios';

const api = axios.create({
  baseURL: 'https://6acbbab8ef37b15040782827.mockapi.io',
  timeout: 10000,
});

function normalize(raw) {
  const source = raw || {};
  const id = source.id == null ? undefined : String(source.id);
  const budgetNumber = Number(source.budget);
  const fallbackImage = 'https://picsum.photos/seed/' + (id || 'experience') + '/600/400';
  const imageValue = typeof source.image === 'string' && source.image !== ''
    ? source.image
    : fallbackImage;
  return {
    id,
    title: typeof source.title === 'string' ? source.title : '',
    description: typeof source.description === 'string' ? source.description : '',
    category: typeof source.category === 'string' ? source.category : '',
    location: typeof source.location === 'string' ? source.location : '',
    budget: Number.isFinite(budgetNumber) ? budgetNumber : 0,
    availableTime: typeof source.availableTime === 'string' ? source.availableTime : '',
    image: imageValue,
  };
}

export async function listExperiences() {
  const response = await api.get('/experiences');
  const items = Array.isArray(response.data) ? response.data : [];
  return items
    .filter((item) => item && item.id != null)
    .map(normalize);
}

export async function createExperience(data) {
  const response = await api.post('/experiences', data);
  return normalize(response.data);
}

export async function updateExperience(id, data) {
  const response = await api.put('/experiences/' + encodeURIComponent(id), data);
  return normalize(response.data);
}

export async function deleteExperience(id) {
  await api.delete('/experiences/' + encodeURIComponent(id));
}
