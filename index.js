const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const dotenv = require("dotenv");

/** Solo Windows suele tener binario; en Linux el paquete puede no instalarse (optionalDependency). */
let printer = null;
try {
  printer = require("@thesusheer/electron-printer");
} catch (e) {
  console.warn(
    "[electron-printer] No disponible (normal en Linux sin build Windows):",
    e.message
  );
}

let mainWindow;
const basePath =
  process.env.NODE_ENV === "development" ? __dirname : process.resourcesPath;
const axios = require("axios");
const { get_data_cliente } = require("./services/data_codigo_barra");
const { get_tottus_zpl } = require("./etiquetas/tottus");
const { get_rendic_zpl } = require("./etiquetas/rendic");
const { get_data_productor } = require("./services/data_codigo_qr");
const { get_walmart_zpl } = require("./etiquetas/walmart");
const { get_cencosud_zpl } = require("./etiquetas/cencosud");
const { get_data_oc } = require("./services/data_oc");
const { get_all_bodegas } = require("./services/data_bodega");
const { get_all_repuesto_bodegas } = require("./services/data_bodega_repuesto");
const { get_usuario_by_id } = require("./services/data_usuario");
const { get_ot_by_id } = require("./services/data_ot");
const { get_equipo_by_id } = require("./services/data_equipo");
const { get_all_equipos } = require("./services/data_list_equipos");
const { get_sugerencias_repuestos } = require("./services/data_sugerencias_repuestos");
const { getHomeAssistantService } = require("./services/homeAssistantService");
const { getOrCreateBodegaId, getBodegaIdBySalaId } = require("./services/bodega_qr_service");

let clientes;
let tipo_cliente;
let productores;
let productos;
let data;

let qr_productores;
let qr_data;

let impresora_seleccionada = "";
const DEFAULT_BACKEND_BASE_URL = "http://192.168.1.59";

// Cargar variables de entorno:
// - Primero: defaults probables (exeDir y el .env del proyecto empaquetado) SIN sobrescribir claves ya existentes.
// - Después: .env en `process.cwd()` CON override, para que puedas corregir BACKEND_BASE_URL sin reempaquetar.
(() => {
  const loaded = [];

  const load = (envPath, override) => {
    try {
      if (!fs.existsSync(envPath)) return;
      dotenv.config({ path: envPath, override: !!override });
      loaded.push(`${envPath}${override ? " (override)" : ""}`);
    } catch {
      // ignore
    }
  };

  // Defaults
  try {
    if (app) {
      const exeDir = path.dirname(app.getPath("exe"));
      load(path.join(exeDir, ".env"), false);
    }
  } catch {
    // ignore
  }
  load(path.join(__dirname, ".env"), false);

  // Override local (recomendado junto al AppImage / desde la carpeta donde ejecutas)
  load(path.join(process.cwd(), ".env"), true);

  if (loaded.length > 0) {
    console.log("Variables .env cargadas desde:", loaded.join(", "));
  } else {
    dotenv.config();
  }

  const effectiveBase = process.env.BACKEND_BASE_URL || DEFAULT_BACKEND_BASE_URL;
  console.log(
    "BACKEND_BASE_URL efectivo:",
    process.env.BACKEND_BASE_URL || `(fallback ${DEFAULT_BACKEND_BASE_URL})`
  );
  const be = String(effectiveBase || "");
  if (/:50800\b/i.test(be)) {
    console.warn(
      "[config] BACKEND_BASE_URL apunta a :50800. Ese puerto suele ser SQL Server; para HTTP/API normalmente NO corresponde. Verifica el .env en tu carpeta de ejecución (override) o el .env junto al AppImage."
    );
  }
})();

function resolveBackendUrl(pathOrUrl) {
  const base = process.env.BACKEND_BASE_URL || DEFAULT_BACKEND_BASE_URL;
  const raw = String(pathOrUrl ?? "");
  if (/^https?:\/\//i.test(raw)) return raw;
  const baseWithSlash = base.endsWith("/") ? base : `${base}/`;
  const cleaned = raw.replace(/^\/+/, "");
  return new URL(cleaned, baseWithSlash).toString();
}

/**
 * Registrar IPC críticos ANTES de cualquier await.
 * Si alguna carga inicial falla (DB, etc), igual debemos poder responder a Angular.
 */
function registerCoreIpcHandlers() {
  // Evitar doble registro si hot-reload o re-ejecución
  if (registerCoreIpcHandlers._registered) return;
  registerCoreIpcHandlers._registered = true;

  /**
   * Proxy genérico para que Angular NO hardcodee IPs/puertos.
   * Angular manda method + path; Electron main arma la URL final con BACKEND_BASE_URL.
   */
  ipcMain.handle("backend-request", async (_event, payload) => {
    try {
      const method = String(payload?.method || "GET").toUpperCase();
      const pathOrUrl = payload?.path;
      const data = payload?.data;
      const headers =
        payload?.headers && typeof payload.headers === "object" ? payload.headers : undefined;
      const url = resolveBackendUrl(pathOrUrl);

      const res = await axios.request({
        method,
        url,
        data,
        headers,
      });

      return res.data;
    } catch (error) {
      const status = error?.response?.status;
      const responseData = error?.response?.data;
      return {
        success: false,
        status,
        error: error?.message || "Error backend-request",
        data: responseData,
      };
    }
  });

  ipcMain.handle("get-backend-base-url", async () => {
    return process.env.BACKEND_BASE_URL || null;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, "build/icons/LogoMin.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
    autoHideMenuBar: true,
  });
  // En desarrollo usa el build del proyecto Angular.
  // En empaquetado, build_angular puede quedar dentro de app.asar.
  const devIndexPath = path.join(
    __dirname,
    "..",
    "angular",
    "dist",
    "sysmant_metrica_op",
    "browser",
    "index.html"
  );
  const prodCandidates = [
    path.join(process.resourcesPath, "build_angular", "index.html"),
    path.join(process.resourcesPath, "app.asar", "build_angular", "index.html"),
    path.join(__dirname, "build_angular", "index.html")
  ];
  const prodIndexPath =
    prodCandidates.find((candidate) => fs.existsSync(candidate)) || prodCandidates[0];
  const indexPath = app.isPackaged ? prodIndexPath : devIndexPath;
  console.log("Cargando frontend desde:", indexPath);
  mainWindow.loadFile(indexPath);
  // mainWindow.webContents.openDevTools(); // Descomenta para depurar
}

app.whenReady().then(async () => {
  // Registrar handlers críticos primero
  registerCoreIpcHandlers();

  createWindow();
  // No bloquear IPC si fallan cargas iniciales
  try {
    await get_data_codigo_barras();
  } catch (e) {
    console.error("Error get_data_codigo_barras:", e?.message || e);
  }
  try {
    await get_data_codigo_qr();
  } catch (e) {
    console.error("Error get_data_codigo_qr:", e?.message || e);
  }
  try {
    const bodegas = await get_all_bodegas();
    console.log(bodegas);
  } catch (e) {
    console.error("Error get_all_bodegas:", e?.message || e);
  }
  try {
    const repuesto_bodegas = await get_all_repuesto_bodegas();
    console.log(repuesto_bodegas);
  } catch (e) {
    console.error("Error get_all_repuesto_bodegas:", e?.message || e);
  }

  const haService = getHomeAssistantService();
  if (process.env.HA_BASE_URL && process.env.HA_TOKEN) {
    try {
      await haService.connect();
      console.log("Home Assistant WebSocket conectado");
    } catch (error) {
      console.error("Home Assistant WebSocket no disponible, se usará REST:", error.message);
    }
  } else {
    console.log("Home Assistant: variables HA_BASE_URL/HA_TOKEN no definidas; omitiendo WebSocket");
  }
  // Escuchar el evento del frontend para obtener la lista de datos para formulario codigo de barras
  ipcMain.handle("get_data_codigo_barras", async () => {
    try {
      return { data, clientes, productores, productos, tipo_cliente };
    } catch (error) {
      return error;
    }
  });

  ipcMain.handle("get_data_codigo_qr", async () => {
    try {
      return { qr_data, qr_productores };
    } catch (error) {
      return error;
    }
  });

  // Handler para recibir datos del QR desde la app móvil
  ipcMain.handle("receive-qr-data-from-mobile", async (event, qrData) => {
    try {
      console.log('Datos QR recibidos desde móvil:', qrData);
      
      // Validar que tenga los campos necesarios
      if (!qrData || !qrData.ot || !qrData.equipo || !qrData.id_usuario) {
        return { 
          success: false, 
          error: 'Datos incompletos. Se requieren: ot, equipo, id_usuario' 
        };
      }

      // Enviar los datos al renderer (Angular) para que genere el QR
      if (mainWindow && mainWindow.webContents) {
        mainWindow.webContents.send('qr-data-from-mobile', qrData);
      }

      return { success: true, message: 'Datos QR recibidos y enviados al frontend' };
    } catch (error) {
      console.error('Error al recibir datos QR desde móvil:', error);
      return { success: false, error: error.message };
    }
  });

  // Escuchar el evento del frontend para obtener la lista de impresoras
  ipcMain.handle("get-printers", async () => {
    try {
      if (!printer) {
        return [];
      }
      const printers = await printer.getPrinters();
      const patronUSB = /USB.*/;
      const impresoras_usb = printers.filter((impresora) =>
        patronUSB.test(impresora.portName)
      );
      if (impresoras_usb.length > 0) {
        impresora_seleccionada = impresoras_usb[0].name;
      }

      return printers;
    } catch (error) {
      console.error("Error al obtener impresoras:", error);
      return [];
    }
  });

  // Nota: backend-request y get-backend-base-url se registran en registerCoreIpcHandlers()

  ipcMain.handle("set-printer", async (event, printerName) => {
    try {
      impresora_seleccionada = printerName;
    } catch (error) {
      console.error("Error al obtener impresoras:", error);
    }
  });

ipcMain.on("print-qr-zpl", async (event, printerName, dataToPrint) => {
  const labelWidth = 600;
  let finalZPL = "";
  for (const item of dataToPrint) {
    const idRepuesto = parseInt(item.id_repuesto) || 0;
    const idBodega = parseInt(item.id_bodega) || 0;
    const codigoProductor = String(item.codigo_productor ?? item.id_bodega ?? "");
    const codigo = String(item.codigo ?? item.id_softland ?? item.id_repuesto ?? "");
    const fechaElab = item.fecha_elab ? new Date(item.fecha_elab) : new Date();
    const rutCliente = String(item.rut_cliente ?? "");
    const numeroOc = String(item.numero_oc ?? "");

    const productoNombre = item.producto || item.nombre_repuesto || "Repuesto";
    const clienteNombre = item.cliente || item.nombre_bodega || "Bodega";
    const productorNombre = item.productor || "Etiqueta";
    const dateStr = fechaElab.toLocaleDateString();

    // JSON para el QR (formato 1P, 2C, 3F, 4C, 5O)
    const qrJsonObj = {
      "1P": codigoProductor,
      "2C": codigo,
      "3F": dateStr,
      "4C": rutCliente,
      "5O": numeroOc,
      "id_repuesto": idRepuesto,
      "id_bodega": idBodega
    };
    const qrJsonString = JSON.stringify(qrJsonObj);

    // Tamaño nombre bodega: un poco más grande, reducido solo si es muy largo
    let cliente_dim = 34;
    if (clienteNombre.length > 12) cliente_dim = 28;
    if (clienteNombre.length > 18) cliente_dim = 24;
    if (clienteNombre.length > 25) cliente_dim = 20;

    let productor_dim = 36;
    let productor_x = 250;
    if (productorNombre.length > 16) {
      productor_dim = 25;
      productor_x = 190;
    }

    const titleColWidth = 260;
    const len = productoNombre.length;
    let titleSize, titleMaxLines;

    if (len <= 12)      { titleSize = 40; titleMaxLines = 1; }
    else if (len <= 18) { titleSize = 34; titleMaxLines = 1; }
    else if (len <= 26) { titleSize = 28; titleMaxLines = 2; }
    else if (len <= 40) { titleSize = 22; titleMaxLines = 3; }
    else                { titleSize = 18; titleMaxLines = 4; }

    const qrY = 95;
    const qrSize = 180;
    const qrCenterX = 280 + Math.floor(qrSize / 2);
    const shiftRight1cm = 80;
    const fbStartX = qrCenterX - Math.floor(labelWidth / 2) + shiftRight1cm;
    const bodegaY = 480;
    const fechaY = 525;
    const zplCode = `^XA
~SD30

^FO280,${qrY}^BQN,2,7
^FDMA,${qrJsonString}^FS
^CI28

^CF0,${titleSize}
^FO330,30^FB${titleColWidth},${titleMaxLines},0,C,0^FD${productoNombre}^FS

^CF0,20
^FO45,170^FDNUMERO OC:${numeroOc || "-"}^FS
^CF0,${cliente_dim}
^FO${fbStartX},${bodegaY}^FB${labelWidth},2,0,C^FD${clienteNombre}^FS
^CF0,22
^FO${fbStartX},${fechaY}^FB${labelWidth},1,0,C^FD${dateStr}^FS
^XZ
`;

    const n = Math.max(1, parseInt(item.cantidadEtiquetas, 10) || 1);
    for (let i = 0; i < n; i++) {
      finalZPL += zplCode;
    }
  }

  // Log para depuración
  if (finalZPL.length > 0) {
    const zplPreview = finalZPL.substring(0, 500);
    console.log('ZPL generado (primeros 500 caracteres):', zplPreview);
    const qrLine = finalZPL.match(/\^FD.*?\^FS/);
    if (qrLine) {
      console.log('Línea QR encontrada en ZPL:', qrLine[0]);
    }
  }

  try {
    if (!printer) {
      event.sender.send("print-status", {
        success: false,
        message:
          "Impresión no disponible: módulo electron-printer no instalado (p. ej. Linux).",
      });
      return;
    }
    printer.printDirect({
      data: finalZPL,
      printer: impresora_seleccionada.trim(),
      type: "RAW",
      success: (jobId) => {
        console.log(`Impresión enviada, ID: ${jobId}`);
        return true;
      },
      error: (err) => {
        console.error(`Error al imprimir: ${err}`);
        return err;
      },
    });
    event.sender.send("print-status", {
      success: true,
      message: "Impresión enviada correctamente.",
    });
  } catch (error) {
    console.error("Error al imprimir:", error);
    event.sender.send("print-status", {
      success: false,
      message: `Error al imprimir: ${error.message}`,
    });
  }
});

  ipcMain.handle(
    "preview-zpl-qr",
    async (event, dataToPrint, dpmm, width, height) => {
      // Parámetros por defecto si no se proporcionan
      const printerDensity = dpmm || "8dpmm";
      const labelWidth = width || "3.937"; // en pulgadas
      const labelHeight = height || "2.756"; // en pulgadas

      let cliente_dim = 40;
      if (dataToPrint.item.cliente.length > 15) {
        cliente_dim = 25;
      }

      let productor_dim = 36;
      let productor_x = 250;
      if (dataToPrint.item.productor.length > 16) {
        productor_dim = 25;
        productor_x = 190;
      }

      // ^FH^FD   {"1P":"76530620","2C":"011001","3F":"23/10/2025","4C":"81201000","5O":"37337"}^FS

      let zplCode = `
                             
                          
                ^XA
                    ^CI28
                    ~SD30
                    ^CF0,35
                    ^FO130,30^FD${dataToPrint.item.producto}^FS
                    ^FO280,130^BQN,2,7^FN
                    ^FH^FD   {"1P":"${
                      dataToPrint.item.codigo_productor
                    }","2C":"${dataToPrint.item.codigo}","3F":"${new Date(
        dataToPrint.item.fecha_elab
      ).toLocaleDateString()}","4C":"${dataToPrint.item.rut_cliente}","5O":"${
        dataToPrint.item.numero_oc
      }"}^FS            

                    ^CF0,20
                    ^FO25,170^FDNUMERO OC:${
                      dataToPrint.item.numero_oc
                    }^FS                  
                    ^CF0,${cliente_dim}
                    ^FO25,490^FD${dataToPrint.item.cliente}^FS                
                    ^FO550,490^FD${new Date(
                      dataToPrint.item.fecha_elab
                    ).toLocaleDateString()}^FS

                    ^CF0,${productor_dim}
                    ^FO${productor_x},420^FD${
        dataToPrint.item.productor
      }^FS                 
                ^XZ
        `;

      try {
        const response = await axios.post(
          `http://api.labelary.com/v1/printers/${printerDensity}/labels/${labelWidth}x${labelHeight}/0/`,
          zplCode,
          {
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Accept: "image/png",
            },
            responseType: "arraybuffer",
          }
        );

        // Convierte los datos binarios de la imagen a una cadena Base64
        const imageBase64 = Buffer.from(response.data, "binary").toString(
          "base64"
        );
        return `data:image/png;base64,${imageBase64}`;
      } catch (error) {
        console.error("Error al previsualizar ZPL:", error.message);
        if (error.response) {
          console.error("Response status:", error.response.status);
          // La respuesta de la API puede contener un mensaje de error legible
          console.error(
            "Response data:",
            Buffer.from(error.response.data).toString()
          );
        }
        return null;
      }
    }
  );

  ipcMain.handle(
    "preview-zpl",
    async (event, dataToPrint, dpmm, width, height) => {
      // Parámetros por defecto si no se proporcionan
      const printerDensity = dpmm || "8dpmm";
      const labelWidth = width || "3.937"; // en pulgadas
      const labelHeight = height || "2.756"; // en pulgadas

      let zplCode = "";
      console.log(dataToPrint);

      switch (dataToPrint.cliente) {
        case "TOTTUS":
          zplCode = await get_tottus_zpl(
            dataToPrint.granel,
            dataToPrint.fecha_vencimiento,
            dataToPrint.producto,
            dataToPrint.capacidad,
            dataToPrint.formato,
            dataToPrint.dun
          );
          break;
        case "SMU":
          zplCode = await get_rendic_zpl(
            dataToPrint.granel,
            dataToPrint.fecha_vencimiento,
            dataToPrint.producto,
            dataToPrint.capacidad,
            dataToPrint.formato,
            dataToPrint.dun
          );
          break;
        case "WALMART":
          zplCode = await get_walmart_zpl(
            dataToPrint.fecha_vencimiento,
            dataToPrint.producto,
            dataToPrint.capacidad,
            dataToPrint.formato,
            dataToPrint.dun,
            dataToPrint.fecha_entrega
          );
          break;
        case "CENCOSUD":
          zplCode = await get_cencosud_zpl(
            dataToPrint.fecha_vencimiento,
            dataToPrint.granel,
            dataToPrint.food_service,
            dataToPrint.fecha_entrega,
            dataToPrint.producto,
            dataToPrint.capacidad,
            dataToPrint.formato,
            dataToPrint.dun,
            dataToPrint.codigo_cliente
          );
          break;
        default:
          zplCode = await get_walmart_zpl(
            dataToPrint.fecha_vencimiento,
            dataToPrint.producto,
            dataToPrint.capacidad,
            dataToPrint.formato,
            dataToPrint.dun,
            dataToPrint.fecha_entrega
          );
          break;
      }

      try {
        const response = await axios.post(
          `http://api.labelary.com/v1/printers/${printerDensity}/labels/${labelWidth}x${labelHeight}/0/`,
          zplCode,
          {
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Accept: "image/png",
            },
            responseType: "arraybuffer",
          }
        );

        // Convierte los datos binarios de la imagen a una cadena Base64
        const imageBase64 = Buffer.from(response.data, "binary").toString(
          "base64"
        );
        return `data:image/png;base64,${imageBase64}`;
      } catch (error) {
        console.error("Error al previsualizar ZPL:", error.message);
        if (error.response) {
          console.error("Response status:", error.response.status);
          // La respuesta de la API puede contener un mensaje de error legible
          console.error(
            "Response data:",
            Buffer.from(error.response.data).toString()
          );
        }
        return null;
      }
    }
  );

  // Escuchar el evento del frontend para imprimir una etiqueta
  ipcMain.on("print-zpl", async (event, printerName, dataToPrint) => {
    // Si dataToPrint es un array, tomar el primer elemento
    if (Array.isArray(dataToPrint) && dataToPrint.length > 0) {
      dataToPrint = dataToPrint[0];
    }
    
    let zplCode = "";

    switch (dataToPrint.cliente) {
      case "TOTTUS":
        zplCode = await get_tottus_zpl(
          dataToPrint.granel,
          dataToPrint.fecha_vencimiento,
          dataToPrint.producto,
          dataToPrint.capacidad,
          dataToPrint.formato,
          dataToPrint.dun
        );
        break;
      case "SMU":
        zplCode = await get_rendic_zpl(
          dataToPrint.granel,
          dataToPrint.fecha_vencimiento,
          dataToPrint.producto,
          dataToPrint.capacidad,
          dataToPrint.formato,
          dataToPrint.dun
        );
        break;
      case "WALMART":
        zplCode = await get_walmart_zpl(
          dataToPrint.fecha_vencimiento,
          dataToPrint.producto,
          dataToPrint.capacidad,
          dataToPrint.formato,
          dataToPrint.dun,
          dataToPrint.fecha_entrega
        );
        break;
      case "CENCOSUD":
        zplCode = await get_cencosud_zpl(
          dataToPrint.fecha_vencimiento,
          dataToPrint.granel,
          dataToPrint.food_service,
          dataToPrint.fecha_entrega,
          dataToPrint.producto,
          dataToPrint.capacidad,
          dataToPrint.formato,
          dataToPrint.dun,
          dataToPrint.codigo_cliente
        );
        break;
      default:
        zplCode = await get_walmart_zpl(
          dataToPrint.fecha_vencimiento,
          dataToPrint.producto,
          dataToPrint.capacidad,
          dataToPrint.formato,
          dataToPrint.dun,
          dataToPrint.fecha_entrega
        );
        break;
    }

    let finalZPL = "";
    // Append the ZPL code for the specified quantity
    const cantidad = dataToPrint.cantidadEtiquetas || dataToPrint.cantidad || 1;
    for (let i = 0; i < cantidad; i++) {
      finalZPL += zplCode;
    }

    try {
      const printerToUse = printerName?.trim() || impresora_seleccionada?.trim() || '';
      console.log(`Intentando imprimir en: ${printerToUse}`);
      console.log(`Longitud del ZPL: ${finalZPL.length} caracteres`);
      console.log(`Cliente: ${dataToPrint.cliente}`);
      
      if (!printerToUse) {
        throw new Error('No se especificó ninguna impresora');
      }
      
      if (!finalZPL || finalZPL.trim().length === 0) {
        throw new Error('El código ZPL está vacío');
      }

      if (!printer) {
        throw new Error(
          'Impresión no disponible: electron-printer no está instalado en este sistema'
        );
      }

      printer.printDirect({
        data: finalZPL,
        printer: printerToUse,
        type: "RAW", // ZPL es RAW
        success: (jobId) => {
          console.log(`Impresión enviada exitosamente, ID: ${jobId}`);
          event.sender.send("print-status", {
            success: true,
            message: "Impresión enviada correctamente.",
          });
        },
        error: (err) => {
          console.error(`Error al imprimir: ${err}`);
          event.sender.send("print-status", {
            success: false,
            message: `Error al imprimir: ${err}`,
          });
        },
      });
    } catch (error) {
      console.error("Error al imprimir:", error);
      event.sender.send("print-status", {
        success: false,
        message: `Error al imprimir: ${error.message}`,
      });
    }
  });

  ipcMain.handle("get-detalle-oc", async (event, numOc) => {
    // Parámetros por defecto si no se proporciona

    try {
      return await get_data_oc(numOc);
    } catch (error) {
      console.error("Error al previsualizar ZPL:", error.message);
      if (error.response) {
        console.error("Response status:", error.response.status);
        // La respuesta de la API puede contener un mensaje de error legible
        console.error(
          "Response data:",
          Buffer.from(error.response.data).toString()
        );
      }
      return null;
    }
  });

  // Handlers para bodega-repuesto
  ipcMain.handle("get-bodegas", async () => {
    try {
      const result = await get_all_bodegas();
      return result;
    } catch (error) {
      console.error("Error al obtener bodegas:", error);
      return { bodegas: [], error: error.message };
    }
  });

  ipcMain.handle("get-repuesto-bodegas", async () => {
    try {
      const result = await get_all_repuesto_bodegas();
      return result;
    } catch (error) {
      console.error("Error al obtener repuesto-bodegas:", error);
      return { repuesto_bodegas: [], error: error.message };
    }
  });

  // Handler para generar o obtener ID única de bodega (sala virtual) para QR
  ipcMain.handle("get-bodega-qr-id", async (event, id_bodega) => {
    try {
      if (!id_bodega) {
        return { success: false, error: "ID de bodega requerido" };
      }
      const salaId = getOrCreateBodegaId(id_bodega);
      return { success: true, salaId, id_bodega };
    } catch (error) {
      console.error("Error al generar ID de bodega para QR:", error);
      return { success: false, error: error.message };
    }
  });

  // Handler para obtener bodega por ID de sala (cuando se escanea el QR)
  ipcMain.handle("get-bodega-by-sala-id", async (event, salaId) => {
    try {
      if (!salaId) {
        return { success: false, error: "ID de sala requerido" };
      }
      const id_bodega = getBodegaIdBySalaId(salaId);
      if (id_bodega === null) {
        return { success: false, error: "Bodega no encontrada para esta ID de sala" };
      }
      
      // Obtener información completa de la bodega
      const bodegasResult = await get_all_bodegas();
      if (bodegasResult.bodegas) {
        const bodega = bodegasResult.bodegas.find(b => b.id_bodega === id_bodega);
        if (bodega) {
          return { success: true, bodega, id_bodega };
        }
      }
      
      return { success: false, error: "Bodega no encontrada" };
    } catch (error) {
      console.error("Error al obtener bodega por ID de sala:", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("crear-solicitud-repuesto", async (event, solicitud) => {
    try {
      console.log('📤 Enviando solicitud al backend:', {
        id_bodega: solicitud.id_bodega,
        id_repuesto: solicitud.id_repuesto,
        cantidad: solicitud.cantidad_solicitada,
        nom_repuesto: solicitud.nombre_repuesto || '',
        id_ot: solicitud.id_ot || null,
        id_equipo: solicitud.id_equipo || null,
        id_usuario: solicitud.id_usuario,
        usuario: solicitud.usuario || ''
      });

      // Llamar al endpoint del backend para crear el consumo
      const response = await axios.post(
        resolveBackendUrl('/mantpurahoja/registro_inventario/addConcsumo_Repuesto_bodega'),
        {
          id_bodega: solicitud.id_bodega,
          id_repuesto: solicitud.id_repuesto,
          cantidad: solicitud.cantidad_solicitada,
          nom_repuesto: solicitud.nombre_repuesto || '',
          id_ot: solicitud.id_ot || null,
          id_equipo: solicitud.id_equipo || null,
          id_usuario: solicitud.id_usuario,
          usuario: solicitud.usuario || ''
        }
      );
      
      console.log('✅ Respuesta del backend recibida:', response.data);
      
      const respuesta = { 
        success: true, 
        message: "Solicitud creada correctamente",
        data: response.data
      };
      
      console.log('📤 Enviando respuesta al frontend:', respuesta);
      return respuesta;
    } catch (error) {
      console.error("❌ Error al crear solicitud:", error);
      console.error("Error response:", error.response?.data);
      console.error("Error message:", error.message);
      return { 
        success: false, 
        error: error.response?.data?.message || error.response?.data?.error || error.message 
      };
    }
  });

  ipcMain.handle("home-assistant-unlock", async () => {
    try {
      const svc = getHomeAssistantService();
      if (svc.getConnectionStatus()) {
        const result = await svc.unlock();
        return { success: true, method: "websocket", result };
      }
      console.log("Home Assistant: WebSocket no conectado, usando REST");
      const result = await svc.unlockViaRest();
      return { success: true, method: "rest", result };
    } catch (error) {
      console.error("Error al abrir chapa electrónica:", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("home-assistant-lock", async () => {
    try {
      const svc = getHomeAssistantService();
      if (svc.getConnectionStatus()) {
        const result = await svc.lock();
        return { success: true, method: "websocket", result };
      }
      if (!process.env.HA_BASE_URL || !process.env.HA_TOKEN || !process.env.HA_LOCK_ENTITY) {
        return { success: false, error: "Configuración Home Assistant incompleta (.env)" };
      }
      const url = `${process.env.HA_BASE_URL.replace(/\/$/, "")}/api/services/lock/lock`;
      const response = await axios.post(
        url,
        { entity_id: process.env.HA_LOCK_ENTITY },
        {
          headers: {
            Authorization: `Bearer ${process.env.HA_TOKEN}`,
            "Content-Type": "application/json",
          },
        }
      );
      return { success: true, method: "rest", data: response.data };
    } catch (error) {
      console.error("Error al cerrar chapa electrónica:", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("home-assistant-get-status", async () => {
    try {
      const svc = getHomeAssistantService();
      const status = await svc.getLockStatus();
      return { success: true, status };
    } catch (error) {
      console.error("Error al obtener estado de la chapa:", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("home-assistant-connect", async () => {
    try {
      const svc = getHomeAssistantService();
      await svc.connect();
      return { success: true, connected: svc.getConnectionStatus() };
    } catch (error) {
      console.error("Error al conectar con Home Assistant:", error);
      return { success: false, error: error.message };
    }
  });

  // Handler para obtener usuario por ID (para login por QR)
  ipcMain.handle("get-usuario-by-id", async (event, id_usuario) => {
    try {
      const usuario = await get_usuario_by_id(id_usuario);
      if (usuario) {
        return { success: true, usuario };
      } else {
        return { success: false, error: "Usuario no encontrado" };
      }
    } catch (error) {
      console.error("Error al obtener usuario:", error);
      return { success: false, error: error.message };
    }
  });

  // Handler para obtener OT por ID
  ipcMain.handle("get-ot-by-id", async (event, id_ot) => {
    try {
      const ot = await get_ot_by_id(id_ot);
      if (ot) {
        return { success: true, ot };
      } else {
        return { success: false, error: "OT no encontrada" };
      }
    } catch (error) {
      console.error("Error al obtener OT:", error);
      return { success: false, error: error.message };
    }
  });

  // Handler para obtener todos los equipos
  ipcMain.handle("get-all-equipos", async (event) => {
    try {
      const equipos = await get_all_equipos();
      return { success: true, equipos };
    } catch (error) {
      console.error("Error en get-all-equipos:", error);
      return { success: false, error: error.message };
    }
  });

  // Handler para obtener equipo por ID
  ipcMain.handle("get-equipo-by-id", async (event, id_equipo) => {
    try {
      const equipo = await get_equipo_by_id(id_equipo);
      if (equipo) {
        return { success: true, equipo };
      } else {
        return { success: false, error: "Equipo no encontrado" };
      }
    } catch (error) {
      console.error("Error al obtener equipo:", error);
      return { success: false, error: error.message };
    }
  });

  // Handler para obtener sugerencias de repuestos basadas en histórico
  // Recibe id_equipo (hardcodeado = 242) para buscar en todos los id_ot asociados
  ipcMain.handle("get-sugerencias-repuestos", async (event, id_equipo) => {
    try {
      const sugerencias = await get_sugerencias_repuestos(id_equipo);
      return { success: true, sugerencias };
    } catch (error) {
      return { success: false, error: error.message, sugerencias: [] };
    }
  });
});

app.on("window-all-closed", () => {
  try {
    getHomeAssistantService().disconnect();
  } catch (_) {}
  
  if (process.platform !== "darwin") {
    app.quit();
  }
});

async function get_data_codigo_barras(params) {
  try {
    const _data = await get_data_cliente();
    tipo_cliente = _data.tipo_cliente;
    clientes = _data.clientes;
    productores = _data.productores;
    productos = _data.productos;
    data = _data.data;
  } catch (error) {
    throw error(error);
  }
}

async function get_data_codigo_qr(params) {
  try {
    const _data = await get_data_productor();
    qr_productores = _data.productores;
    qr_data = _data.data;
  } catch (error) {
    throw error(error);
  }
}