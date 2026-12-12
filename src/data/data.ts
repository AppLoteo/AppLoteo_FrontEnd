import { BarChart3, Building2, CircleDollarSign, ClipboardList, Home, Map, MapPinned, Users, User, BookmarkCheck, Wrench } from 'lucide-react';

export const BALCARCE_LOGO = '/loteo-balcarce-norte-logo.jpeg';
export const SIFRAN_LOGO = '/sifran-invin-logo.jpeg';

export const navItems = [
  { key: 'dashboard', label: 'Resumen general', icon: Home },
  { key: 'loteos', label: 'Loteos', icon: Building2 },
  { key: 'manzanas', label: 'Manzanas', icon: Map },
  { key: 'lotes', label: 'Lotes', icon: MapPinned },
  { key: 'clientes', label: 'Clientes', icon: Users },
  { key: 'reservas', label: 'Reservas', icon: BookmarkCheck },
  { key: 'ventas', label: 'Ventas', icon: CircleDollarSign },
  { key: 'cobranzas', label: 'Cobranzas', icon: ClipboardList },
  { key: 'reportes', label: 'Reportes', icon: BarChart3 },
  { key: 'usuarios', label: 'Usuarios', icon: User },
  {
    key: 'herramientas',
    label: 'Planes de pago',
    icon: Wrench,
    group: 'Herramientas',
  },
];

export const initialLots = [
  { id: 'A-01', block: 'A', area: '360 m²', status: 'Disponible', price: '$18.000.000', service: 'Red electrica', loteo: 'Balcarce Norte' },
  { id: 'A-02', block: 'A', area: '360 m²', status: 'Vendido', price: '$18.000.000', service: 'Gas Natural', loteo: 'Balcarce Norte' },
  { id: 'B-14', block: 'B', area: '420 m²', status: 'Reservado', price: '$21.500.000', service: 'Agua Corriente', loteo: 'Balcarce Norte' },
  { id: 'C-08', block: 'C', area: '300 m²', status: 'Disponible', price: '$15.500.000', service: 'Red electrica, Gas Natural, Cloacas, Agua Corriente', loteo: 'Balcarce Norte' },
];

export const clients = [
  { name: 'María Belén Acosta', dni: '31.458.902', lot: 'A-02', paid: 8, total: 36, status: 'Al día' },
  { name: 'Tomás Ezequiel Ruiz', dni: '28.912.774', lot: 'B-14', paid: 4, total: 48, status: 'Pendiente' },
  { name: 'Lucía Fernández', dni: '34.107.556', lot: 'C-03', paid: 21, total: 36, status: 'Moroso' },
];
