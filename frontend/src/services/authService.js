import { httpClient } from '../api/httpClient';

export const authService = {
  async login(email, password) {
    return httpClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async signup({ nome, email, password }) {
    return httpClient('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ nome, email, password }),
    });
  },

  // Rotas prontas para quando adicionar no controllerAuth.js
  async forgotPassword(email) {
    return httpClient('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async deleteAccount() {
    return httpClient('/auth/account', {
      method: 'DELETE',
    });
  },

  async updateProfile({ nome, email }) {
    return httpClient('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ nome, email }),
    });
  },

  async updatePassword(password) {
    return httpClient('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ password }),
    });
  },
};