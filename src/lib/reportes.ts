import type { Categoria, Objeto } from '@/types/models';
import type { SolicitudConObjeto } from '@/services/types';
import {
  CATEGORIAS,
  CATEGORIA_LABEL,
  ESTADO_OBJETO_LABEL,
  ESTADO_SOLICITUD_LABEL,
  TIPO_LABEL,
} from '@/lib/textos';
import { formatFecha, formatFechaHora, hoyISO } from '@/lib/fechas';

export type TipoPeriodoReporte = 'semana' | 'mes' | 'rango';
export type FormatoExportacion = 'csv' | 'pdf';

export interface OpcionPeriodo {
  value: string;
  label: string;
  desde: string;
  hasta: string;
}

export interface SeccionesReporte {
  resumen: boolean;
  publicaciones: boolean;
  solicitudes: boolean;
}

export interface CategoriaReporte {
  categoria: Categoria;
  label: string;
  total: number;
  porcentaje: number;
}

export interface ResumenReporte {
  desde: string;
  hasta: string;
  etiquetaPeriodo: string;
  objetos: Objeto[];
  solicitudes: SolicitudConObjeto[];
  perdidos: number;
  encontrados: number;
  enProceso: number;
  recuperados: number;
  ocultos: number;
  tasaRecuperacion: number;
  pendientes: number;
  aprobadas: number;
  rechazadas: number;
  porCategoria: CategoriaReporte[];
}

const fmtCorto = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const fmtMesAnio = new Intl.DateTimeFormat('es-PE', {
  month: 'long',
  year: 'numeric',
});

/** Convierte un Date local a YYYY-MM-DD sin desfases por zona horaria UTC. */
export function toISODateLocal(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Extrae YYYY-MM-DD local desde un string ISO de fecha o fecha-hora. */
export function extraerFechaLocal(iso: string): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return toISODateLocal(parsed);
}

/** Genera opciones de las últimas `cantidad` semanas (Lunes a Domingo). */
export function obtenerOpcionesSemanas(cantidad = 12): OpcionPeriodo[] {
  const hoy = new Date();
  hoy.setHours(12, 0, 0, 0);
  const diaSemana = hoy.getDay(); // 0 domingo, 1 lunes...
  const diffALunes = diaSemana === 0 ? -6 : 1 - diaSemana;

  const inicioSemanaActual = new Date(hoy);
  inicioSemanaActual.setDate(hoy.getDate() + diffALunes);

  const opciones: OpcionPeriodo[] = [];
  for (let i = 0; i < cantidad; i += 1) {
    const lunes = new Date(inicioSemanaActual);
    lunes.setDate(inicioSemanaActual.getDate() - i * 7);

    const domingo = new Date(lunes);
    domingo.setDate(lunes.getDate() + 6);

    const desde = toISODateLocal(lunes);
    const hasta = toISODateLocal(domingo);
    const rangoTexto = `${fmtCorto.format(lunes)} – ${fmtCorto.format(domingo)}`;

    let prefijo = 'Semana del ';
    if (i === 0) prefijo = 'Esta semana: ';
    else if (i === 1) prefijo = 'Semana pasada: ';

    opciones.push({
      value: `${desde}_${hasta}`,
      label: `${prefijo}${rangoTexto}`,
      desde,
      hasta,
    });
  }
  return opciones;
}

/** Genera opciones de meses combinando los últimos 12 meses y los meses presentes en los datos. */
export function obtenerOpcionesMeses(
  objetos: Objeto[],
  solicitudes: SolicitudConObjeto[]
): OpcionPeriodo[] {
  const mesesSet = new Set<string>();
  const hoy = new Date();

  for (let i = 0; i < 12; i += 1) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    mesesSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  for (const obj of objetos) {
    const fecha = extraerFechaLocal(obj.fecha);
    if (fecha.length >= 7) mesesSet.add(fecha.slice(0, 7));
  }

  for (const sol of solicitudes) {
    const fecha = extraerFechaLocal(sol.creadoEn);
    if (fecha.length >= 7) mesesSet.add(fecha.slice(0, 7));
  }

  return Array.from(mesesSet)
    .sort((a, b) => b.localeCompare(a))
    .map((ym) => {
      const [yStr, mStr] = ym.split('-');
      const year = Number(yStr);
      const monthIndex = Number(mStr) - 1;
      const inicio = new Date(year, monthIndex, 1, 12, 0, 0, 0);
      const fin = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0);
      const etiquetaBruta = fmtMesAnio.format(inicio);
      const label = etiquetaBruta.charAt(0).toUpperCase() + etiquetaBruta.slice(1);

      return {
        value: ym,
        label,
        desde: toISODateLocal(inicio),
        hasta: toISODateLocal(fin),
      };
    });
}

/** Devuelve el rango completo desde el registro más antiguo hasta hoy. */
export function obtenerRangoHistorial(
  objetos: Objeto[],
  solicitudes: SolicitudConObjeto[]
): { desde: string; hasta: string } {
  const hoy = hoyISO();
  const fechas: string[] = [];

  for (const o of objetos) {
    const f = extraerFechaLocal(o.fecha);
    if (f) fechas.push(f);
  }
  for (const s of solicitudes) {
    const f = extraerFechaLocal(s.creadoEn);
    if (f) fechas.push(f);
  }

  if (fechas.length === 0) return { desde: hoy, hasta: hoy };
  fechas.sort();
  return {
    desde: fechas[0] <= hoy ? fechas[0] : hoy,
    hasta: hoy,
  };
}

/** Construye un reporte filtrado y agregado para el periodo [desde, hasta]. */
export function construirReporte(
  objetos: Objeto[],
  solicitudes: SolicitudConObjeto[],
  desde: string,
  hasta: string,
  etiquetaPeriodo: string
): ResumenReporte {
  const objetosFiltrados = objetos
    .filter((o) => {
      const f = extraerFechaLocal(o.fecha);
      return Boolean(f) && f >= desde && f <= hasta;
    })
    .sort((a, b) => extraerFechaLocal(b.fecha).localeCompare(extraerFechaLocal(a.fecha)));

  const solicitudesFiltradas = solicitudes
    .filter((s) => {
      const f = extraerFechaLocal(s.creadoEn);
      return Boolean(f) && f >= desde && f <= hasta;
    })
    .sort((a, b) => extraerFechaLocal(b.creadoEn).localeCompare(extraerFechaLocal(a.creadoEn)));

  const perdidos = objetosFiltrados.filter((o) => o.estado === 'perdido').length;
  const encontrados = objetosFiltrados.filter((o) => o.estado === 'encontrado').length;
  const enProceso = objetosFiltrados.filter((o) => o.estado === 'en_proceso').length;
  const recuperados = objetosFiltrados.filter((o) => o.estado === 'recuperado').length;
  const ocultos = objetosFiltrados.filter((o) => Boolean(o.oculto)).length;

  const totalObj = objetosFiltrados.length;
  const tasaRecuperacion = totalObj > 0 ? Math.round((recuperados / totalObj) * 100) : 0;

  const pendientes = solicitudesFiltradas.filter((s) => s.estado === 'pendiente').length;
  const aprobadas = solicitudesFiltradas.filter((s) => s.estado === 'aprobada').length;
  const rechazadas = solicitudesFiltradas.filter((s) => s.estado === 'rechazada').length;

  const conteosCategoria = new Map<Categoria, number>();
  for (const cat of CATEGORIAS) {
    conteosCategoria.set(cat.value, 0);
  }
  for (const o of objetosFiltrados) {
    conteosCategoria.set(o.categoria, (conteosCategoria.get(o.categoria) || 0) + 1);
  }

  const porCategoria: CategoriaReporte[] = CATEGORIAS.map((c) => {
    const total = conteosCategoria.get(c.value) || 0;
    return {
      categoria: c.value,
      label: c.label,
      total,
      porcentaje: totalObj > 0 ? Math.round((total / totalObj) * 100) : 0,
    };
  });

  return {
    desde,
    hasta,
    etiquetaPeriodo,
    objetos: objetosFiltrados,
    solicitudes: solicitudesFiltradas,
    perdidos,
    encontrados,
    enProceso,
    recuperados,
    ocultos,
    tasaRecuperacion,
    pendientes,
    aprobadas,
    rechazadas,
    porCategoria,
  };
}

function escapeCSVCell(valor: string | number): string {
  const str = String(valor);
  const seguro = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(seguro)) {
    return `"${seguro.replace(/"/g, '""')}"`;
  }
  return seguro;
}

function filaCSV(celdas: (string | number)[]): string {
  return celdas.map(escapeCSVCell).join(',');
}

/** Exporta el reporte en formato CSV compatible con Excel (UTF-8 con BOM). */
export function exportarReporteCSV(
  reporte: ResumenReporte,
  secciones: SeccionesReporte,
  tipoPeriodo: TipoPeriodoReporte,
  nombreAdmin: string
): void {
  const lineas: string[] = [];
  const fechaEmision = formatFechaHora(new Date().toISOString());

  lineas.push(filaCSV(['Encuéntralo - Reporte Administrativo']));
  lineas.push(filaCSV(['Periodo cubierto', reporte.etiquetaPeriodo]));
  lineas.push(filaCSV(['Rango exacto', `${formatFecha(reporte.desde)} al ${formatFecha(reporte.hasta)}`]));
  lineas.push(filaCSV(['Fecha de emisión', fechaEmision]));
  lineas.push(filaCSV(['Generado por', nombreAdmin]));
  lineas.push('');

  if (secciones.resumen) {
    lineas.push(filaCSV(['RESUMEN GENERAL']));
    lineas.push(filaCSV(['Indicador', 'Cantidad']));
    lineas.push(filaCSV(['Total de publicaciones en el periodo', reporte.objetos.length]));
    lineas.push(filaCSV(['Objetos perdidos', reporte.perdidos]));
    lineas.push(filaCSV(['Objetos encontrados', reporte.encontrados]));
    lineas.push(filaCSV(['Objetos en proceso', reporte.enProceso]));
    lineas.push(filaCSV(['Objetos recuperados', reporte.recuperados]));
    lineas.push(filaCSV(['Publicaciones ocultas por moderación', reporte.ocultos]));
    lineas.push(filaCSV(['Tasa de recuperación (%)', `${reporte.tasaRecuperacion}%`]));
    lineas.push(filaCSV(['Total de solicitudes en el periodo', reporte.solicitudes.length]));
    lineas.push(filaCSV(['Solicitudes pendientes', reporte.pendientes]));
    lineas.push(filaCSV(['Solicitudes aprobadas', reporte.aprobadas]));
    lineas.push(filaCSV(['Solicitudes rechazadas', reporte.rechazadas]));
    lineas.push('');

    lineas.push(filaCSV(['DISTRIBUCIÓN POR CATEGORÍA']));
    lineas.push(filaCSV(['Categoría', 'Cantidad', 'Porcentaje']));
    for (const cat of reporte.porCategoria) {
      lineas.push(filaCSV([cat.label, cat.total, `${cat.porcentaje}%`]));
    }
    lineas.push('');
  }

  if (secciones.publicaciones) {
    lineas.push(filaCSV([`DETALLE DE PUBLICACIONES (${reporte.objetos.length})`]));
    lineas.push(
      filaCSV([
        'Fecha suceso',
        'Tipo de reporte',
        'Estado',
        'Objeto',
        'Categoría',
        'Ubicación',
        'Visibilidad',
        'Fecha registro',
      ])
    );
    for (const o of reporte.objetos) {
      lineas.push(
        filaCSV([
          formatFecha(o.fecha),
          TIPO_LABEL[o.tipo],
          ESTADO_OBJETO_LABEL[o.estado],
          o.nombre,
          CATEGORIA_LABEL[o.categoria],
          o.ubicacion,
          o.oculto ? 'Oculta' : 'Visible',
          formatFechaHora(o.creadoEn),
        ])
      );
    }
    lineas.push('');
  }

  if (secciones.solicitudes) {
    lineas.push(filaCSV([`DETALLE DE SOLICITUDES (${reporte.solicitudes.length})`]));
    lineas.push(
      filaCSV([
        'Fecha solicitud',
        'Objeto',
        'Estado',
        'Solicitante',
        'Fecha resolución',
        'Motivo de rechazo',
      ])
    );
    for (const s of reporte.solicitudes) {
      lineas.push(
        filaCSV([
          formatFechaHora(s.creadoEn),
          s.objeto?.nombre || 'Objeto eliminado',
          ESTADO_SOLICITUD_LABEL[s.estado],
          s.solicitanteNombre || 'Usuario institucional',
          s.resueltaEn ? formatFechaHora(s.resueltaEn) : '—',
          s.motivoRechazo || '—',
        ])
      );
    }
  }

  const contenido = `\uFEFF${lineas.join('\r\n')}`;
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `reporte-encuentralo-${tipoPeriodo}-${reporte.desde}_a_${reporte.hasta}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Genera un documento limpio e inicia la impresión/guardado en PDF mediante iframe oculto. */
export function exportarReportePDF(
  reporte: ResumenReporte,
  secciones: SeccionesReporte,
  nombreAdmin: string
): void {
  const fechaEmision = formatFechaHora(new Date().toISOString());

  const seccionResumenHtml = secciones.resumen
    ? `
      <section class="bloque">
        <h2>Resumen general</h2>
        <div class="kpi-grid">
          <div class="kpi"><span>Total publicaciones</span><strong>${reporte.objetos.length}</strong></div>
          <div class="kpi"><span>Perdidos</span><strong>${reporte.perdidos}</strong></div>
          <div class="kpi"><span>Encontrados</span><strong>${reporte.encontrados}</strong></div>
          <div class="kpi"><span>En proceso</span><strong>${reporte.enProceso}</strong></div>
          <div class="kpi"><span>Recuperados</span><strong>${reporte.recuperados}</strong></div>
          <div class="kpi"><span>Tasa recuperación</span><strong>${reporte.tasaRecuperacion}%</strong></div>
          <div class="kpi"><span>Solicitudes totales</span><strong>${reporte.solicitudes.length}</strong></div>
          <div class="kpi"><span>Aprobadas / Pend.</span><strong>${reporte.aprobadas} / ${reporte.pendientes}</strong></div>
        </div>
        <h3>Distribución por categoría</h3>
        <table>
          <thead>
            <tr><th>Categoría</th><th class="num">Cantidad</th><th class="num">Porcentaje</th></tr>
          </thead>
          <tbody>
            ${reporte.porCategoria
              .map(
                (c) =>
                  `<tr><td>${escapeHtml(c.label)}</td><td class="num">${c.total}</td><td class="num">${c.porcentaje}%</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `
    : '';

  const seccionPublicacionesHtml = secciones.publicaciones
    ? `
      <section class="bloque">
        <h2>Detalle de publicaciones (${reporte.objetos.length})</h2>
        ${
          reporte.objetos.length === 0
            ? '<p class="vacio">No se registraron publicaciones en este periodo.</p>'
            : `
          <table>
            <thead>
              <tr>
                <th>Fecha suceso</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Objeto</th>
                <th>Categoría</th>
                <th>Ubicación</th>
                <th>Visibilidad</th>
              </tr>
            </thead>
            <tbody>
              ${reporte.objetos
                .map(
                  (o) => `
                  <tr>
                    <td>${escapeHtml(formatFecha(o.fecha))}</td>
                    <td>${escapeHtml(TIPO_LABEL[o.tipo])}</td>
                    <td>${escapeHtml(ESTADO_OBJETO_LABEL[o.estado])}</td>
                    <td><strong>${escapeHtml(o.nombre)}</strong></td>
                    <td>${escapeHtml(CATEGORIA_LABEL[o.categoria])}</td>
                    <td>${escapeHtml(o.ubicacion)}</td>
                    <td>${o.oculto ? 'Oculta' : 'Visible'}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>`
        }
      </section>
    `
    : '';

  const seccionSolicitudesHtml = secciones.solicitudes
    ? `
      <section class="bloque">
        <h2>Detalle de solicitudes (${reporte.solicitudes.length})</h2>
        ${
          reporte.solicitudes.length === 0
            ? '<p class="vacio">No se registraron solicitudes en este periodo.</p>'
            : `
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Objeto</th>
                <th>Estado</th>
                <th>Solicitante</th>
                <th>Resolución</th>
                <th>Motivo rechazo</th>
              </tr>
            </thead>
            <tbody>
              ${reporte.solicitudes
                .map(
                  (s) => `
                  <tr>
                    <td>${escapeHtml(formatFechaHora(s.creadoEn))}</td>
                    <td><strong>${escapeHtml(s.objeto?.nombre || 'Objeto eliminado')}</strong></td>
                    <td>${escapeHtml(ESTADO_SOLICITUD_LABEL[s.estado])}</td>
                    <td>${escapeHtml(s.solicitanteNombre || 'Usuario institucional')}</td>
                    <td>${s.resueltaEn ? escapeHtml(formatFechaHora(s.resueltaEn)) : '—'}</td>
                    <td>${s.motivoRechazo ? escapeHtml(s.motivoRechazo) : '—'}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>`
        }
      </section>
    `
    : '';

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>Reporte Encuéntralo - ${escapeHtml(reporte.desde)} a ${escapeHtml(reporte.hasta)}</title>
    <style>
      @page { size: A4 portrait; margin: 16mm 14mm; }
      * { box-sizing: border-box; }
      body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.45; }
      header { border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
      header h1 { margin: 0 0 4px; font-size: 18px; color: #1e1b4b; }
      header p { margin: 0; color: #475569; font-size: 11px; }
      .meta { text-align: right; font-size: 10.5px; color: #334155; }
      .bloque { margin-bottom: 20px; page-break-inside: auto; }
      h2 { font-size: 13px; color: #1e293b; border-left: 3px solid #4f46e5; padding-left: 8px; margin: 0 0 10px; }
      h3 { font-size: 11.5px; color: #334155; margin: 14px 0 8px; }
      .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
      .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
      .kpi span { display: block; font-size: 9.5px; text-transform: uppercase; color: #475569; font-weight: 600; }
      .kpi strong { display: block; font-size: 16px; color: #0f172a; margin-top: 2px; }
      table { width: 100%; border-collapse: collapse; margin-top: 4px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
      th { background: #f1f5f9; font-weight: 700; color: #1e293b; font-size: 10px; text-transform: uppercase; }
      tr { page-break-inside: avoid; }
      .num { text-align: right; font-variant-numeric: tabular-nums; }
      .vacio { color: #64748b; font-style: italic; }
      footer { margin-top: 24px; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size: 9.5px; color: #64748b; text-align: center; }
    </style>
  </head>
  <body>
    <header>
      <div>
        <h1>Encuéntralo · Reporte Administrativo</h1>
        <p>Periodo: <strong>${escapeHtml(reporte.etiquetaPeriodo)}</strong> (${escapeHtml(formatFecha(reporte.desde))} al ${escapeHtml(formatFecha(reporte.hasta))})</p>
      </div>
      <div class="meta">
        <div><strong>Emitido:</strong> ${escapeHtml(fechaEmision)}</div>
        <div><strong>Responsable:</strong> ${escapeHtml(nombreAdmin)}</div>
      </div>
    </header>
    ${seccionResumenHtml}
    ${seccionPublicacionesHtml}
    ${seccionSolicitudesHtml}
    <footer>Documento generado automáticamente desde el Panel de Administración de Encuéntralo.</footer>
  </body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.srcdoc = html;

  const limpiar = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      limpiar();
      return;
    }
    win.addEventListener('afterprint', limpiar, { once: true });
    win.focus();
    win.print();
    setTimeout(limpiar, 60000);
  };

  document.body.appendChild(iframe);
}
