const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getPrinters: () => ipcRenderer.invoke('get-printers'),
    printZPL: (printerName, zplCode) => ipcRenderer.send('print-zpl', printerName, zplCode),
    onPrintStatus: (callback) => ipcRenderer.on('print-status', (event, message) => callback(message)),
    previewZPL: (zplCode) => ipcRenderer.invoke('preview-zpl', zplCode),
    get_data_codigo_barra: () => ipcRenderer.invoke('get_data_codigo_barras'),
    get_data_codigo_qr: () => ipcRenderer.invoke('get_data_codigo_qr'),
    printZPLQR: (printerName, zplCode) => ipcRenderer.send('print-qr-zpl', printerName, zplCode),
    setPrinter: (printerName) => ipcRenderer.invoke('set-printer', printerName),
    previewZPLQR: (zplCode) => ipcRenderer.invoke('preview-zpl-qr', zplCode),
    getOc: (NumOc) => ipcRenderer.invoke('get-detalle-oc', NumOc),
    getBodegas: () => ipcRenderer.invoke('get-bodegas'),
    getRepuestoBodegas: () => ipcRenderer.invoke('get-repuesto-bodegas'),
    crearSolicitudRepuesto: (solicitud) => ipcRenderer.invoke('crear-solicitud-repuesto', solicitud),
    
    // Home Assistant API
    homeAssistantUnlock: () => ipcRenderer.invoke('home-assistant-unlock'),
    homeAssistantLock: () => ipcRenderer.invoke('home-assistant-lock'),
    homeAssistantGetStatus: () => ipcRenderer.invoke('home-assistant-get-status'),
    homeAssistantConnect: () => ipcRenderer.invoke('home-assistant-connect'),
    
    // Usuario API
    getUsuarioById: (id_usuario) => ipcRenderer.invoke('get-usuario-by-id', id_usuario),
    
    // OT API
    getOtById: (id_ot) => ipcRenderer.invoke('get-ot-by-id', id_ot),
    
    // Equipo API
    getEquipoById: (id_equipo) => ipcRenderer.invoke('get-equipo-by-id', id_equipo),
    getAllEquipos: () => ipcRenderer.invoke('get-all-equipos'),
    
    // Sugerencias de Repuestos API (recibe id_equipo para buscar en todos los id_ot asociados)
    getSugerenciasRepuestos: (id_equipo) => ipcRenderer.invoke('get-sugerencias-repuestos', id_equipo),
    
    // QR Login desde móvil
    receiveQrDataFromMobile: (qrData) => ipcRenderer.invoke('receive-qr-data-from-mobile', qrData),
    onQrDataFromMobile: (callback) => ipcRenderer.on('qr-data-from-mobile', (event, data) => callback(data)),
    
    // QR Bodega (Sala Virtual)
    getBodegaQrId: (id_bodega) => ipcRenderer.invoke('get-bodega-qr-id', id_bodega),
    getBodegaBySalaId: (salaId) => ipcRenderer.invoke('get-bodega-by-sala-id', salaId),

    /**
     * Proxy genérico hacia el backend (la URL real se resuelve en Electron main).
     * @param {string} method - GET|POST|PUT|PATCH|DELETE
     * @param {string} path - Ruta relativa (por ej: "/mantpurahoja/login/") o URL absoluta
     * @param {any} data - Body para métodos con payload
     * @param {Record<string,string>} headers - Headers opcionales (por ej: { "x-token": token })
     */
    backendRequest: (method, path, data, headers) =>
      ipcRenderer.invoke('backend-request', { method, path, data, headers }),

    // Entrega la base URL de backend configurada en Electron (BACKEND_BASE_URL)
    getBackendBaseUrl: () => ipcRenderer.invoke('get-backend-base-url'),

});