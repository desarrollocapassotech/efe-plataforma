/**
 * Textos de ayuda del admin (el "?" de cada pantalla y de los campos que no se explican solos).
 * Escritos para quien usa el admin todos los días, sin términos técnicos. Mismo patrón que Faktia.
 */
export const AYUDA_PANTALLA = {
  dashboard:
    'Accesos rápidos a lo que más se usa: facturar el mes, escribir un informe y ver la app. El resto está en el menú.',
  clientes:
    'Los clientes de asesoramiento de EFE. Desde acá los cargás, los editás, ves su ficha y les mandás mensajes. Si uno deja el servicio, deshabilitalo: no se borra nada y lo podés volver a habilitar.',
  fichaCliente:
    'Todo lo de un cliente en un lugar: sus datos, su suscripción, sus facturas, sus mensajes y las notas internas, que el cliente nunca ve.',
  formCliente:
    'Los campos con * son obligatorios. Los datos fiscales hacen falta recién para facturarle; los podés completar más adelante.',
  mensajes:
    'El chat con cada cliente y sus notas internas. Las notas son solo para EFE: el cliente no las ve.',
  brokers:
    'Los brokers con los que operan los clientes. A los que pagan comisión se les factura cada mes desde Facturación mensual.',
  formBroker:
    'Con el nombre alcanza para crearlo. Los datos fiscales hacen falta para facturarle las comisiones.',
  planes:
    'Los planes son los abonos mensuales que se cobran a los clientes. En Suscripciones ves qué plan y qué monto paga cada uno. Se factura mes vencido.',
  servicios:
    'Servicios que se cobran una sola vez (por ejemplo, un asesoramiento puntual). El nombre es el texto que sale en la factura.',
  facturas:
    'Todas las facturas emitidas a clientes y brokers. Se emiten en ARCA a través de Faktia. Si una salió mal, anulala: se emite una nota de crédito por el total.',
  nuevaFactura:
    'Para facturar algo fuera de la facturación mensual. Revisá el resumen antes de emitir: una factura emitida no se puede editar, solo anular.',
  facturacionMensual:
    'Emite de una vez las facturas del mes: las suscripciones de los clientes y las comisiones de los brokers. Elegí el mes, revisá los montos y confirmá.',
  usuariosPlataforma:
    'Las personas registradas en la app de EFE. Ves su plan (Free o Premium) y cuánto la usan. Por privacidad solo ves cantidades, nunca montos ni movimientos.',
  comentarios:
    'Lo que escriben los usuarios desde "Dejar un comentario" en la app. Marcalos como leídos a medida que los revisás.',
  informes:
    'Los informes que se publican en la app, en Más → Informes. Un borrador no se ve hasta que lo publiques. Los de acceso Premium solo los leen completos los usuarios Premium.',
  editorInforme:
    'El resumen es lo que se ve en el listado y lo único que leen los usuarios Free en los informes Premium. Los cambios de un informe publicado se ven en la app al guardar.',
  obligaciones:
    'Las obligaciones negociables (ONs) del analizador de la app, para usuarios Premium. Las publicadas se ven en la app. Los precios se actualizan con Pegar precios (Traer de IOL o la tabla pegada de IOL o PPI), o solos si está prendida la actualización automática.',
  curvaONs:
    'La misma curva que ven los usuarios en la app: TIR contra duration modificada de las ONs en dólares publicadas, con la línea de tendencia. Arranca con las marcadas "En la curva principal"; se pueden sumar u ocultar otras sin cambiar nada para los usuarios.',
  editorObligacion:
    'La ficha y el cronograma de pagos de la ON. Con eso y el último precio, la app calcula la TIR, la paridad y el calendario de cobros.',
  emisores:
    'Las empresas que emiten las ONs, con el semáforo de EFE sobre su calidad crediticia. El semáforo se ve en la app con su fecha y su criterio.',
  editorEmisor:
    'Si le ponés color al semáforo, cargá también la fecha del análisis y el criterio: se muestran en la app al lado del color.',
} as const;

export const AYUDA_CAMPO = {
  // Obligaciones negociables
  onPreciosAutomaticos:
    'Prendido, los precios de las ONs se actualizan solos cada 20 minutos, de 10:30 a 17:30, en días de rueda de BYMA. Pegar precios a mano sigue funcionando: el precio más nuevo es el que vale, hasta la siguiente actualización automática.',
  onMoneda:
    'En qué moneda se emitió: dólares, dólar linked (se paga en pesos al tipo de cambio oficial) o pesos.',
  onLey:
    'Bajo qué ley se emitió. Las de ley Nueva York suelen pagarse afuera, en dólar cable (CCL).',
  onTipoTasa: 'Si la tasa es fija o variable. Casi todas las ONs en dólares son de tasa fija.',
  onPagos: 'Cada cuánto paga intereses. Tiene que coincidir con las fechas del cronograma.',
  onSeCobraEn:
    'Dónde cobra el inversor: dólar MEP (en una cuenta en Argentina) o dólar cable (CCL, afuera).',
  onLamina:
    'La cantidad mínima de valor nominal que se puede comprar. La mínima inversión es lámina × precio ÷ 100.',
  onNotas: 'Texto corto que ven los usuarios en la ficha de la ON. Dejalo vacío si no hace falta.',
  onRevisar:
    'Qué dato falta confirmar con el prospecto. Solo lo ve EFE. Cuando lo confirmes, destildá "Para revisar".',
  onOrigen: 'De dónde salió cada dato (Excel, prospecto, reporte). Solo lo ve EFE.',
  onCronograma:
    'Cada fila es un pago: fecha, interés y capital que devuelve, por cada 100 de valor nominal original, como figuran en el prospecto. Alcanza con cargar los pagos que faltan: las cuotas de capital suman lo que queda por devolver (100 si todavía no devolvió nada).',
  onPrecios:
    'El último precio es el que usa la app para calcular la TIR. Cargalo acá o pegá la tabla completa desde el listado.',
  onFiltroEstado:
    'Publicadas: se ven en la app. Borradores: solo en el admin. Vencidas: ya pagaron todo. Sin precio de hoy: no tienen cotización de hoy. En el monitor: la selección de EFE. Para revisar: tienen algún dato sin confirmar.',
  // Emisores
  emiClasificacion:
    'Es la lectura de EFE sobre la calidad crediticia del emisor. Verde: relativamente alta. Amarillo: intermedia o con más incertidumbre. Rojo: riesgo elevado. En la web se muestra con la fecha del análisis y el criterio, y no es una recomendación.',
  emiFecha: 'El día en que se hizo el análisis. Se muestra en la app junto al color.',
  emiCriterio: 'En pocas palabras, por qué tiene ese color. Lo leen los usuarios en la app.',
  // Informes
  infAcceso:
    'Todos: cualquier usuario lo lee completo. Premium: los usuarios Free ven el título y el resumen.',
  infResumen: 'Dos o tres líneas que se ven en el listado de informes y en la vista previa.',
  // Clientes
  cliPerfil:
    'El perfil de inversor del cliente (conservador, moderado o agresivo), según lo conversado con él.',
  cliSuscripcion: 'El plan y el monto que se le factura por mes. El mes de alta se cobra completo.',
  cliFiscales:
    'Documento, condición frente al IVA, razón social y domicilio fiscal. Hacen falta para emitirle facturas.',
  cliNotas: 'Notas internas sobre el cliente. Solo las ve EFE.',
  // Facturas
  facPuntoVenta:
    'El punto de venta de ARCA desde el que sale la factura. Si hay uno solo, dejalo así.',
  facConcepto:
    'Servicios: pide el período que se factura y el vencimiento del pago. Es lo que corresponde para el asesoramiento.',
  facPeriodo:
    'Desde y hasta qué día corresponde lo que se factura (por ejemplo, el mes del abono).',
  facVencimiento: 'Hasta cuándo tiene el cliente para pagar. Sale impreso en la factura.',
  facMes: 'El mes que se factura. Se cobra mes vencido: en diciembre se factura noviembre.',
  facComisiones:
    'El total del mes que le corresponde a cada broker. Los que quedan vacíos no se facturan.',
  // Usuarios de la plataforma
  usuActividad: 'Muestra solo a quienes entraron a la app en los últimos 7, 30 o 90 días.',
} as const;
