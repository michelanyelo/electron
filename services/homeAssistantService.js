const WebSocket = require('ws');
const axios = require('axios');
require('dotenv').config();

class HomeAssistantService {
  constructor() {
    this.baseUrl = process.env.HA_BASE_URL || '';
    this.token = process.env.HA_TOKEN || '';
    this.lockEntity = process.env.HA_LOCK_ENTITY || '';
    this.ws = null;
    this.messageId = 1;
    this.pendingMessages = new Map();
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 3000;
  }

  /**
   * Obtiene la URL del WebSocket desde la URL base de Home Assistant
   */
  getWebSocketUrl() {
    if (!this.baseUrl) {
      throw new Error('URL base de Home Assistant no está configurada');
    }

    // Convertir http:// a ws:// y https:// a wss://
    let wsUrl = this.baseUrl.replace(/^http/, 'ws');
    
    // Si la URL termina con /, removerla
    if (wsUrl.endsWith('/')) {
      wsUrl = wsUrl.slice(0, -1);
    }
    
    // Agregar la ruta del WebSocket API
    return `${wsUrl}/api/websocket`;
  }

  /**
   * Conecta al WebSocket de Home Assistant
   */
  async connect() {
    return new Promise((resolve, reject) => {
      try {
        const wsUrl = this.getWebSocketUrl();
        console.log('Conectando a Home Assistant WebSocket:', wsUrl);

        this.ws = new WebSocket(wsUrl);

        this.ws.on('open', () => {
          console.log('WebSocket abierto, esperando autenticación...');
          // El estado isConnected se establecerá después de la autenticación
        });

        this.ws.on('message', (data) => {
          try {
            const message = JSON.parse(data.toString());
            this.handleMessage(message);
          } catch (error) {
            console.error('Error al parsear mensaje:', error);
          }
        });

        this.ws.on('error', (error) => {
          console.error('Error en WebSocket:', error);
          this.isConnected = false;
          reject(error);
        });

        this.ws.on('close', () => {
          console.log('WebSocket cerrado');
          this.isConnected = false;
          this.attemptReconnect();
        });

        // Esperar a que se complete la autenticación
        const authTimeout = setTimeout(() => {
          if (!this.isConnected) {
            reject(new Error('Timeout en la autenticación de WebSocket'));
          }
        }, 10000);

        this.onAuthSuccess = () => {
          clearTimeout(authTimeout);
          this.isConnected = true;
          this.reconnectAttempts = 0;
          console.log('Autenticación exitosa con Home Assistant');
          resolve();
        };

        this.onAuthError = (error) => {
          clearTimeout(authTimeout);
          this.isConnected = false;
          reject(error);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Maneja los mensajes recibidos del WebSocket
   */
  handleMessage(message) {
    // Manejar autenticación
    if (message.type === 'auth_required') {
      console.log('Autenticación requerida, enviando token...');
      this.ws.send(JSON.stringify({
        type: 'auth',
        access_token: this.token
      }));
      return;
    }

    if (message.type === 'auth_ok') {
      if (this.onAuthSuccess) {
        this.onAuthSuccess();
      }
      return;
    }

    if (message.type === 'auth_invalid') {
      const error = new Error('Token de autenticación inválido');
      if (this.onAuthError) {
        this.onAuthError(error);
      }
      return;
    }

    // Manejar respuestas a mensajes pendientes
    if (message.id && this.pendingMessages.has(message.id)) {
      const { resolve, reject } = this.pendingMessages.get(message.id);
      this.pendingMessages.delete(message.id);

      if (message.success) {
        resolve(message.result);
      } else {
        reject(new Error(message.error?.message || 'Error desconocido'));
      }
    }
  }

  /**
   * Intenta reconectar al WebSocket
   */
  attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Máximo de intentos de reconexión alcanzado');
      return;
    }

    this.reconnectAttempts++;
    console.log(`Intentando reconectar (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    setTimeout(() => {
      this.connect().catch((error) => {
        console.error('Error al reconectar:', error);
      });
    }, this.reconnectDelay);
  }

  /**
   * Envía un mensaje al WebSocket y espera la respuesta
   */
  async sendMessage(type, payload = {}) {
    return new Promise((resolve, reject) => {
      if (!this.isConnected || !this.ws) {
        reject(new Error('WebSocket no está conectado'));
        return;
      }

      const id = this.messageId++;
      const message = {
        id,
        type,
        ...payload
      };

      this.pendingMessages.set(id, { resolve, reject });

      // Timeout para evitar que el mensaje quede pendiente indefinidamente
      setTimeout(() => {
        if (this.pendingMessages.has(id)) {
          this.pendingMessages.delete(id);
          reject(new Error('Timeout esperando respuesta del WebSocket'));
        }
      }, 10000);

      this.ws.send(JSON.stringify(message));
    });
  }

  /**
   * Llama a un servicio de Home Assistant
   */
  async callService(domain, service, serviceData = {}) {
    try {
      const result = await this.sendMessage('call_service', {
        domain,
        service,
        service_data: serviceData
      });
      return result;
    } catch (error) {
      console.error('Error al llamar servicio:', error);
      throw error;
    }
  }

  /**
   * Abre la chapa electronica (unlock)
   */
  async unlock() {
    if (!this.lockEntity) {
      throw new Error('Entidad de la chapa electronica no está configurada');
    }

    try {
      console.log(`Abriendo chapa electronica: ${this.lockEntity}`);
      const result = await this.callService('lock', 'unlock', {
        entity_id: this.lockEntity
      });
      console.log('Chapa abierta exitosamente');
      return { success: true, result };
    } catch (error) {
      console.error('Error al abrir la chapa:', error);
      throw error;
    }
  }

  /**
   * Cierra la chapa electronica (lock)
   */
  async lock() {
    if (!this.lockEntity) {
      throw new Error('Entidad de la chapa electronica no está configurada');
    }

    try {
      console.log(`Cerrando chapa electronica: ${this.lockEntity}`);
      const result = await this.callService('lock', 'lock', {
        entity_id: this.lockEntity
      });
      console.log('Chapa cerrada exitosamente');
      return { success: true, result };
    } catch (error) {
      console.error('Error al cerrar la chapa:', error);
      throw error;
    }
  }

  /**
   * Obtiene el estado de la chapa usando la API REST (método alternativo)
   */
  async getLockStatus() {
    if (!this.baseUrl || !this.token || !this.lockEntity) {
      throw new Error('Configuración de Home Assistant incompleta');
    }

    try {
      const url = `${this.baseUrl}/api/states/${this.lockEntity}`;
      const response = await axios.get(url, {
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error al obtener estado de la chapa:', error);
      throw error;
    }
  }

  /**
   * Abre la chapa usando la API REST (método alternativo si WebSocket falla)
   */
  async unlockViaRest() {
    if (!this.baseUrl || !this.token || !this.lockEntity) {
      throw new Error('Configuración de Home Assistant incompleta');
    }

    try {
      const url = `${this.baseUrl}/api/services/lock/unlock`;
      const response = await axios.post(
        url,
        { entity_id: this.lockEntity },
        {
          headers: {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      console.log('Chapa abierta exitosamente vía REST');
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Error al abrir la chapa vía REST:', error);
      throw error;
    }
  }

  /**
   * Cierra la conexión WebSocket
   */
  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
      this.pendingMessages.clear();
    }
  }

  /**
   * Verifica si está conectado
   */
  getConnectionStatus() {
    return this.isConnected;
  }
}

// Exportar una instancia singleton
let homeAssistantInstance = null;

function getHomeAssistantService() {
  if (!homeAssistantInstance) {
    homeAssistantInstance = new HomeAssistantService();
  }
  return homeAssistantInstance;
}

module.exports = { getHomeAssistantService, HomeAssistantService };

