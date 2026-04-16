// SN_ENV = SIN ENVASE = NO INCLUYE FECHA VENCIMIENTO
// CN_ENV = CON ENVASE = INCLUYE FECHA VENCIMIENTO
// PRE_ELAB = PRE ELABORADO = INCLUYE FECHA VENCIMIENTO


async function get_tottus_zpl(GRANEL, F_VENC, DESCR_PROD, CAPACIDAD, FORMATO, DUN) {
    let _formato
    let is_fvenc
    switch (FORMATO) {
        case 'UN':
            _formato = 'Unidades'
            break;
        case 'KG':
            _formato = 'Kilogramos'

            break;
        case 'BOL':
            _formato = 'Bolsas'
            break;
        default:
            _formato = 'Unidades'
            break;
    }

    switch (GRANEL) {
        case 'Granel Sin Envase':
            is_fvenc = false
            break;
        case 'Granel Con Envase':
            is_fvenc = true
            break;
        case 'Pre Elaborado':
            is_fvenc = true
            break;
        default:
            is_fvenc = true
            break;
    }

    let centra_descr = 180
    let size = 43
    if (DESCR_PROD.length > 19 && DESCR_PROD.length < 25) {
        centra_descr = 120
    } else if (DESCR_PROD.length >= 25 && DESCR_PROD.length < 29) {
        centra_descr = 100
    } else if (DESCR_PROD.length >= 29) {
        centra_descr = 100
        size = 30
    }


    let zpl =
        `
        ^XA
        ^CI28
        ~SD30
        ^PW800^LL560
        ^LH0,0

        ; ---- Razon Social ----
        ^CF0,60
        ^FO200,20^FDPunto Azul S.A^FS

        ; ---- Descripcion Producto ----
        ^CF0,${size}
        ^FO${centra_descr},140^FD${DESCR_PROD}^FS

        ; ---- Codigo de barras DUN ----
        ^BY3,2,150
        ^FO120,200^BCN,150,Y,N,N
        ^FD${DUN}^FS

        ; ---- Capacidad por caja ----
        ^FO100,450^AAEN,30,15^FD${CAPACIDAD} ${_formato} x Caja^FS


        ${!is_fvenc ? '' : ` 
            ; ---- Fechas ----        
            ^FO510,450^AAEN,30,15^FDFecha Venc:^FS
            ^FO510,500^AAEN,30,15^FD${F_VENC}^FS`
        }      
        ^XZ
    `
    return zpl
}

module.exports = {
    get_tottus_zpl
}
