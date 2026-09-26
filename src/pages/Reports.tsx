// @ts-nocheck
import React, { useState } from 'react';
import { BarChart3, ClipboardList } from 'lucide-react';
import { cn } from '../lib/utils.ts';
import { clients } from '../data/data.ts';
import PageHeading from '../components/PageHeading.tsx';
import Status from '../components/Status.tsx';
import './Reports.css';

function Reports() {
  const [show, setShow] = useState(false);

  const debtors = clients
    .filter((c) => c.status !== 'Al día')
    .concat([
      {
        name: 'Carlos Medina',
        dni: '29.554.201',
        lot: 'D-04',
        paid: 2,
        total: 36,
        status: 'Moroso',
      },
    ]);

  return (
    <div className="reports-element-0">

      <PageHeading
        title="Reportes"
        eyebrow="Información para decidir"
        description="Generá reportes operativos y financieros del loteo."
      />

      <div className="reports-element-1">

        {/* ==========================================
            ESTADO DE VENTAS
        ========================================== */}

        <button className="reports-element-2">
          <span className="reports-element-3">
            <BarChart3 className="reports-element-4" />
          </span>

          <h2 className="reports-element-5">
            Estado de ventas
          </h2>

          <p className="reports-element-6">
            Resumen de lotes vendidos, reservados y libres por manzana.
          </p>

          <span className="reports-element-7">
            Generar reporte →
          </span>
        </button>


        {/* ==========================================
            COBRANZAS POR CLIENTE
        ========================================== */}

        <button
          onClick={() => setShow(true)}
          className="reports-element-8"
        >
          <span className="reports-element-9">
            <ClipboardList className="reports-element-10" />
          </span>

          <h2 className="reports-element-11">
            Cobranzas por cliente
          </h2>

          <p className="reports-element-12">
            Detalle de cuotas pagas, pendientes y vencimientos.
          </p>

          <span className="reports-element-13">
            Ver clientes deudores →
          </span>
        </button>

      </div>


      {/* ==========================================
          CLIENTES DEUDORES
      ========================================== */}

      {show && (
        <div className="reports-element-14">

          <h2 className="reports-element-15">
            Clientes deudores y morosos
          </h2>

          <div className="reports-element-16">

            {debtors.map((c) => (
              <div
                key={c.dni}
                className="reports-element-17"
              >

                <div>
                  <strong className="reports-element-18">
                    {c.name}
                  </strong>

                  <p className="reports-element-19">
                    DNI {c.dni} · Lote {c.lot}
                  </p>
                </div>

                <Status value={c.status} />

              </div>
            ))}

          </div>

        </div>
      )}

    </div>
  );
}

export default Reports;
