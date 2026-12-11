import React, { useMemo, useState } from 'react';
import type { Objeto } from '@/types/models';
import type { SolicitudConObjeto } from '@/services/types';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatFecha, hoyISO } from '@/lib/fechas';
import {
  construirReporte,
  exportarReporteCSV,
  exportarReportePDF,
  obtenerOpcionesMeses,
  obtenerOpcionesSemanas,
  obtenerRangoHistorial,
  toISODateLocal,
  type FormatoExportacion,
  type SeccionesReporte,
  type TipoPeriodoReporte,
} from '@/lib/reportes';
import {
  Calendar,
  CalendarDays,
  CalendarRange,
  FileDown,
  FileSpreadsheet,
  Printer,
  AlertCircle,
} from 'lucide-react';

interface ModalExportarReporteProps {
  abierto: boolean;
  alCerrar: () => void;
  objetos: Objeto[];
  solicitudes: SolicitudConObjeto[];
  nombreAdmin: string;
}

export const ModalExportarReporte: React.FC<ModalExportarReporteProps> = ({
  abierto,
  alCerrar,
  objetos,
  solicitudes,
  nombreAdmin,
}) => {
  const { mostrarToast } = useToast();
  const hoy = hoyISO();

  const opcionesSemanas = useMemo(() => obtenerOpcionesSemanas(12), []);
  const opcionesMeses = useMemo(() => obtenerOpcionesMeses(objetos, solicitudes), [objetos, solicitudes]);
  const rangoHistorial = useMemo(() => obtenerRangoHistorial(objetos, solicitudes), [objetos, solicitudes]);

  const [tipoPeriodo, setTipoPeriodo] = useState<TipoPeriodoReporte>('mes');
  const [semanaSeleccionada, setSemanaSeleccionada] = useState<string>(opcionesSemanas[0]?.value || '');
  const [mesSeleccionado, setMesSeleccionado] = useState<string>(opcionesMeses[0]?.value || '');
  const [fechaDesde, setFechaDesde] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toISODateLocal(d);
  });
  const [fechaHasta, setFechaHasta] = useState<string>(hoy);

  const [secciones, setSecciones] = useState<SeccionesReporte>({
    resumen: true,
    publicaciones: true,
    solicitudes: true,
  });
  const [formato, setFormato] = useState<FormatoExportacion>('csv');

  // Calcular periodo activo y validar si es rango personalizado
  const periodoActivo = useMemo(() => {
    if (tipoPeriodo === 'semana') {
      const encontrada = opcionesSemanas.find((s) => s.value === semanaSeleccionada) || opcionesSemanas[0];
      return {
        desde: encontrada?.desde || hoy,
        hasta: encontrada?.hasta || hoy,
        etiqueta: encontrada?.label || 'Semana actual',
        valido: true,
        error: null as string | null,
      };
    }

    if (tipoPeriodo === 'mes') {
      const encontrado = opcionesMeses.find((m) => m.value === mesSeleccionado) || opcionesMeses[0];
      return {
        desde: encontrado?.desde || hoy,
        hasta: encontrado?.hasta || hoy,
        etiqueta: encontrado?.label || 'Mes actual',
        valido: true,
        error: null as string | null,
      };
    }

    if (!fechaDesde || !fechaHasta) {
      return {
        desde: fechaDesde,
        hasta: fechaHasta,
        etiqueta: 'Rango personalizado',
        valido: false,
        error: 'Selecciona tanto la fecha inicial como la fecha final.',
      };
    }

    if (fechaDesde > fechaHasta) {
      return {
        desde: fechaDesde,
        hasta: fechaHasta,
        etiqueta: 'Rango personalizado',
        valido: false,
        error: 'La fecha "Desde" no puede ser posterior a la fecha "Hasta".',
      };
    }

    return {
      desde: fechaDesde,
      hasta: fechaHasta,
      etiqueta: `Del ${formatFecha(fechaDesde)} al ${formatFecha(fechaHasta)}`,
      valido: true,
      error: null as string | null,
    };
  }, [tipoPeriodo, semanaSeleccionada, mesSeleccionado, fechaDesde, fechaHasta, opcionesSemanas, opcionesMeses, hoy]);

  const reporte = useMemo(() => {
    if (!periodoActivo.valido) {
      return construirReporte([], [], hoy, hoy, periodoActivo.etiqueta);
    }
    return construirReporte(objetos, solicitudes, periodoActivo.desde, periodoActivo.hasta, periodoActivo.etiqueta);
  }, [objetos, solicitudes, periodoActivo, hoy]);

  const algunaSeccionActiva = secciones.resumen || secciones.publicaciones || secciones.solicitudes;
  const hayRegistros = reporte.objetos.length > 0 || reporte.solicitudes.length > 0;
  const puedeExportar = periodoActivo.valido && algunaSeccionActiva && hayRegistros;

  const aplicarAtajoRango = (dias: number | 'anio' | 'todo') => {
    if (dias === 'todo') {
      setFechaDesde(rangoHistorial.desde);
      setFechaHasta(rangoHistorial.hasta);
      return;
    }
    if (dias === 'anio') {
      const year = new Date().getFullYear();
      setFechaDesde(`${year}-01-01`);
      setFechaHasta(hoy);
      return;
    }
    const inicio = new Date();
    inicio.setDate(inicio.getDate() - dias);
    setFechaDesde(toISODateLocal(inicio));
    setFechaHasta(hoy);
  };

  const toggleSeccion = (clave: keyof SeccionesReporte) => {
    setSecciones((prev) => ({ ...prev, [clave]: !prev[clave] }));
  };

  const handleExportar = () => {
    if (!puedeExportar) return;
    if (formato === 'csv') {
      exportarReporteCSV(reporte, secciones, tipoPeriodo, nombreAdmin);
      mostrarToast('Reporte CSV descargado correctamente.', 'exito');
    } else {
      exportarReportePDF(reporte, secciones, nombreAdmin);
      mostrarToast('Vista de impresión / PDF lista para guardar.', 'info');
    }
    alCerrar();
  };

  return (
    <Modal
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Generar reporte administrativo"
      anchoMax="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Paso 1: Tipo de periodo */}
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-bold text-slate-800">
            1. Tipo de periodo
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setTipoPeriodo('semana')}
              aria-pressed={tipoPeriodo === 'semana'}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                tipoPeriodo === 'semana'
                  ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Por semana</span>
            </button>

            <button
              type="button"
              onClick={() => setTipoPeriodo('mes')}
              aria-pressed={tipoPeriodo === 'mes'}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                tipoPeriodo === 'mes'
                  ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Por mes</span>
            </button>

            <button
              type="button"
              onClick={() => setTipoPeriodo('rango')}
              aria-pressed={tipoPeriodo === 'rango'}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                tipoPeriodo === 'rango'
                  ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <CalendarRange className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Rango de fechas</span>
            </button>
          </div>
        </fieldset>

        {/* Paso 2: Selector de periodo */}
        <div className="space-y-3">
          {tipoPeriodo === 'semana' && (
            <Select
              label="2. Seleccionar semana (Lunes a Domingo)"
              value={semanaSeleccionada}
              onChange={(e) => setSemanaSeleccionada(e.target.value)}
              options={opcionesSemanas.map((s) => ({ value: s.value, label: s.label }))}
            />
          )}

          {tipoPeriodo === 'mes' && (
            <Select
              label="2. Seleccionar mes"
              value={mesSeleccionado}
              onChange={(e) => setMesSeleccionado(e.target.value)}
              options={opcionesMeses.map((m) => ({ value: m.value, label: m.label }))}
            />
          )}

          {tipoPeriodo === 'rango' && (
            <div className="space-y-3">
              <p className="text-sm font-bold text-slate-800">
                2. Definir rango de fechas
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  type="date"
                  label="Desde"
                  max={hoy}
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                />
                <Input
                  type="date"
                  label="Hasta"
                  max={hoy}
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">Atajos:</span>
                <button
                  type="button"
                  onClick={() => aplicarAtajoRango(7)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                >
                  Últimos 7 días
                </button>
                <button
                  type="button"
                  onClick={() => aplicarAtajoRango(30)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                >
                  Últimos 30 días
                </button>
                <button
                  type="button"
                  onClick={() => aplicarAtajoRango('anio')}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                >
                  Este año
                </button>
                <button
                  type="button"
                  onClick={() => aplicarAtajoRango('todo')}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                >
                  Todo el historial
                </button>
              </div>

              {periodoActivo.error && (
                <p role="alert" className="text-sm font-medium text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{periodoActivo.error}</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Paso 3: Secciones y formato */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-800">
              3. Secciones a incluir
            </legend>
            <div className="space-y-1.5">
              <label className="flex min-h-[44px] items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={secciones.resumen}
                  onChange={() => toggleSeccion('resumen')}
                  className="h-4 w-4 rounded text-brand-600"
                />
                <span>Resumen y métricas por categoría</span>
              </label>

              <label className="flex min-h-[44px] items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={secciones.publicaciones}
                  onChange={() => toggleSeccion('publicaciones')}
                  className="h-4 w-4 rounded text-brand-600"
                />
                <span>Detalle de publicaciones ({reporte.objetos.length})</span>
              </label>

              <label className="flex min-h-[44px] items-center gap-2.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer text-sm text-slate-800">
                <input
                  type="checkbox"
                  checked={secciones.solicitudes}
                  onChange={() => toggleSeccion('solicitudes')}
                  className="h-4 w-4 rounded text-brand-600"
                />
                <span>Detalle de solicitudes ({reporte.solicitudes.length})</span>
              </label>
            </div>
            {!algunaSeccionActiva && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                Marca al menos una sección para generar el reporte.
              </p>
            )}
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-800">
              4. Formato de exportación
            </legend>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setFormato('csv')}
                aria-pressed={formato === 'csv'}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm flex items-center gap-3 transition-colors ${
                  formato === 'csv'
                    ? 'bg-brand-50 border-brand-500 text-brand-900 font-semibold'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <FileSpreadsheet className="w-5 h-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <div className="font-semibold">Archivo CSV (Excel)</div>
                  <div className="text-xs text-slate-500">Tablas organizadas para hojas de cálculo</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormato('pdf')}
                aria-pressed={formato === 'pdf'}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-sm flex items-center gap-3 transition-colors ${
                  formato === 'pdf'
                    ? 'bg-brand-50 border-brand-500 text-brand-900 font-semibold'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Printer className="w-5 h-5 shrink-0 text-brand-600" aria-hidden="true" />
                <div>
                  <div className="font-semibold">Documento PDF / Imprimir</div>
                  <div className="text-xs text-slate-500">Diseño formal listo para guardar o imprimir</div>
                </div>
              </button>
            </div>
          </fieldset>
        </div>

        {/* Vista previa en vivo del periodo */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Vista previa del periodo
            </span>
            {periodoActivo.valido && (
              <span className="text-xs font-semibold text-brand-700">
                {formatFecha(reporte.desde)} – {formatFecha(reporte.hasta)}
              </span>
            )}
          </div>

          {!periodoActivo.valido ? (
            <p className="text-xs text-slate-500">
              Corrige el rango de fechas para visualizar los totales del periodo.
            </p>
          ) : !hayRegistros ? (
            <p className="text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
              No existen publicaciones ni solicitudes registradas en este periodo. Selecciona otra semana, mes o rango.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">Publicaciones</div>
                  <div className="text-lg font-extrabold text-slate-900">{reporte.objetos.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">Solicitudes</div>
                  <div className="text-lg font-extrabold text-slate-900">{reporte.solicitudes.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">Recuperación</div>
                  <div className="text-lg font-extrabold text-emerald-700">{reporte.tasaRecuperacion}%</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>Perdidos: <strong className="text-slate-900">{reporte.perdidos}</strong></span>
                <span>Encontrados: <strong className="text-slate-900">{reporte.encontrados}</strong></span>
                <span>En proceso: <strong className="text-slate-900">{reporte.enProceso}</strong></span>
                <span>Recuperados: <strong className="text-slate-900">{reporte.recuperados}</strong></span>
              </div>
            </div>
          )}
        </div>

        {/* Acciones (Cancelar izquierda, Principal derecha - IHC §9) */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <Button type="button" variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleExportar}
            disabled={!puedeExportar}
            className="gap-2"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>{formato === 'csv' ? 'Exportar CSV' : 'Generar PDF'}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};
