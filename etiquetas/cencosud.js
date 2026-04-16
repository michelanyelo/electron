// SN_ENV = SIN ENVASE = NO INCLUYE FECHA VENCIMIENTO
// CN_ENV = CON ENVASE = INCLUYE FECHA VENCIMIENTO
// PRE_ELAB = PRE ELABORADO = INCLUYE FECHA VENCIMIENTO


async function get_cencosud_zpl(F_VENC, GRANEL, FOOD_SVC, F_ENT, DESCR_PROD, CAPACIDAD, FORMATO, DUN, CODIGO_SAP) {
    let _formato
    let is_fvenc

    let zpl = ''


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

    if (FOOD_SVC) {


        zpl =
            `
            ^XA
            ^CI28
            ~SD30
            ~TA000
            ~JSN
            ^LT0
            ^MNW
            ^MTT
            ^PON
            ^PMN
            ^LH0,0
            ^JMA
            ^PR8,8       
            ^JUS
            ^LRN
            ^CI27
            ^PA0,1,1,0
            ^MMT
            ^PW799
            ^LL561
            ^LS0
            ^BY3,2,176
            ^FO130,200^BCN,176,Y,N,N
            ^FD${DUN}^FS
            ^FT174,94^A0N,68,63^FH\^CI28^FDPUNTO AZUL S.A^FS^CI27
            ^FT265,162^A0N,31,30^FH\^CI28^FD${DESCR_PROD}^FS^CI27
            ^FT40,426^A0N,25,25^FH\^CI28^FDSAP ${CODIGO_SAP}^FS^CI27
            ^BY2,3,50^FT57,522^BCN,,Y,N
            ^FH\^FD${F_VENC}^FS
            ^FT619,508^A0N,25,25^FH\^CI28^FD${F_ENT}^FS^CI27
            ^FT307,437^A0N,23,23^FH\^CI28^FD${CAPACIDAD} ${_formato} por Caja^FS^CI27
            ^XZ
        `

    } else {
        zpl =
            `
            ^XA
            ^CI28        
            ~TA000
            ~JSN
            ^LT0
            ^MNW
            ^MTT
            ^PON
            ^PMN
            ^LH0,0
            ^JMA
            ^PR8,8
            ~SD30
            ^JUS
            ^LRN
            ^CI27
            ^PA0,1,1,0
            ^MMT
            ^PW799
            ^LL561
            ^LS0
            ^BY3,2,176
            ^FO130,200^BCN,176,Y,N,N
            ^FD${DUN}^FS
            ^FT174,94^A0N,68,63^FH\^CI28^FDPUNTO AZUL S.A^FS^CI27
            ^FT265,162^A0N,31,30^FH\^CI28^FD${DESCR_PROD}^FS^CI27
            ^FT40,426^A0N,25,25^FH\^CI28^FDSAP ${CODIGO_SAP}^FS^CI27
            ^BY2,3,50^FT410,508^BCN,,Y,N
            ^FH\^FD${F_ENT}^FS
          
            ^FT307,437^A0N,23,23^FH\^CI28^FD${CAPACIDAD} ${_formato} por Caja^FS^CI27
            ^XZ


            
        `
    }




    console.log(zpl)

    return zpl
}

module.exports = {
    get_cencosud_zpl
}
