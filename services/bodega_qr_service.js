const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

function getStorageFilePath() {
  // En app empaquetada, app.asar es de solo lectura.
  // userData siempre es escribible por usuario en Linux/Windows/macOS.
  const writableBasePath = app.getPath('userData');
  return path.join(writableBasePath, 'data', 'bodega_qr_ids.json');
}

function ensureStorageDir() {
  const storageFile = getStorageFilePath();
  const dataDir = path.dirname(storageFile);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return storageFile;
}

// Cargar datos desde el archivo
function loadBodegaIds() {
  const storageFile = ensureStorageDir();
  try {
    if (fs.existsSync(storageFile)) {
      const data = fs.readFileSync(storageFile, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error al cargar IDs de bodegas:', error);
  }
  return {};
}

// Guardar datos en el archivo
function saveBodegaIds(bodegaIds) {
  const storageFile = ensureStorageDir();
  try {
    fs.writeFileSync(storageFile, JSON.stringify(bodegaIds, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error al guardar IDs de bodegas:', error);
    return false;
  }
}

/**
 * Genera o recupera una ID única para una bodega
 * @param {number} id_bodega - ID de la bodega en la base de datos
 * @returns {string} - ID única generada para la bodega (sala virtual)
 */
function getOrCreateBodegaId(id_bodega) {
  const bodegaIds = loadBodegaIds();
  
  // Si ya existe una ID para esta bodega, retornarla
  if (bodegaIds[id_bodega]) {
    return bodegaIds[id_bodega];
  }
  
  // Si no existe, generar una nueva ID única usando crypto
  const nuevaId = crypto.randomUUID ? crypto.randomUUID() : generateUUID();
  bodegaIds[id_bodega] = nuevaId;
  
  // Guardar en el archivo
  if (saveBodegaIds(bodegaIds)) {
    console.log(`ID generada para bodega ${id_bodega}: ${nuevaId}`);
    return nuevaId;
  } else {
    throw new Error('Error al guardar la ID de la bodega');
  }
}

/**
 * Obtiene el ID de bodega a partir de la ID única (sala virtual)
 * @param {string} salaId - ID única de la sala virtual
 * @returns {number|null} - ID de la bodega o null si no se encuentra
 */
function getBodegaIdBySalaId(salaId) {
  const bodegaIds = loadBodegaIds();
  
  // Buscar la bodega que tiene esta ID
  for (const [id_bodega, id_sala] of Object.entries(bodegaIds)) {
    if (id_sala === salaId) {
      return parseInt(id_bodega, 10);
    }
  }
  
  return null;
}

/**
 * Obtiene todas las asociaciones ID-Bodega
 * @returns {Object} - Objeto con las asociaciones
 */
function getAllBodegaIds() {
  return loadBodegaIds();
}

/**
 * Genera un UUID si crypto.randomUUID no está disponible
 * @returns {string} - UUID generado
 */
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Regenera una nueva ID para una bodega (útil si se necesita cambiar)
 * @param {number} id_bodega - ID de la bodega
 * @returns {string} - Nueva ID generada
 */
function regenerateBodegaId(id_bodega) {
  const bodegaIds = loadBodegaIds();
  const nuevaId = crypto.randomUUID ? crypto.randomUUID() : generateUUID();
  bodegaIds[id_bodega] = nuevaId;
  
  if (saveBodegaIds(bodegaIds)) {
    console.log(`ID regenerada para bodega ${id_bodega}: ${nuevaId}`);
    return nuevaId;
  } else {
    throw new Error('Error al regenerar la ID de la bodega');
  }
}

module.exports = {
  getOrCreateBodegaId,
  getBodegaIdBySalaId,
  getAllBodegaIds,
  regenerateBodegaId
};

