# Cambios aplicados (nuevo PDF cambios_a_realizar.pdf)

## NUEVO) Módulo de RESERVAS
Se agregó una pantalla nueva "Reservas" en el menú (la ven el Admin, Reportes y
Ventas). Desde ahí se toma la reserva de un lote:
- Se elige un lote LIBRE y se carga la seña en US$ y el cliente (por DNI; si no
  existe se crea el cliente automáticamente).
- Al confirmar, el lote pasa a estado RESERVADO y su valor de venta se muestra
  descontando la seña ya pagada (precio - seña). En la lista de Lotes se ve el
  precio de lista y el saldo con la seña descontada.
- Se puede cancelar una reserva: el lote vuelve a quedar LIBRE y recupera su
  precio completo.
- Cuando después se concreta la venta de un lote reservado, la reserva queda
  marcada como CONVERTIDA y el lote toma su precio normal.

## 7) Permisos de los roles VENTA y COBRANZA (CORREGIDO)
Era el error principal: al entrar con Ventas o Cobranza daba "No tenés permisos".
- RolesGuard ahora normaliza los roles: "VENTA" (como lo guarda la base) y
  "VENTAS" (como estaba escrito en algunos controladores) se tratan como el
  mismo rol. Igual para COBRANZA/COBRANZAS. Así el permiso ya no se rompe por
  singular/plural.
- Se abrió la LECTURA (GET) de /loteos, /manzanas, /lotes, /usuarios y /roles a
  Ventas y Cobranza (antes eran solo de Admin, por eso no cargaba la pantalla).
- Crear/editar/borrar sigue siendo solo de Admin. Ventas además puede crear el
  cliente al registrar una venta.

## Pendiente para la próxima entrega
- Recuperar contraseña + mandar la contraseña por mail al crear un cliente:
  el envío de correo necesita un servidor de mail (SMTP) que este entorno no
  tiene. Se implementará con un aviso claro y datos de configuración.
- Reservas y mostrar siempre el valor en $ tomando el dólar (se continúa).

## 2) El Header muestra el nombre del usuario logueado (CORREGIDO)
Antes mostraba siempre "Félix Ros". Ahora muestra el nombre y apellido reales
del usuario que inició sesión (y sus iniciales).

## 3) Cierre de sesión automático al vencer el token (CORREGIDO)
Si el token vence, el sistema cierra la sesión solo y vuelve a la pantalla de
inicio de sesión, sin quedar colgado.

## 4) Admin entra a "Loteos" y luego al "Resumen" (CORREGIDO)
Al iniciar sesión, el Admin va directo a la sección Loteos. Al elegir (o crear)
un loteo, pasa automáticamente al Resumen (Dashboard) de ese loteo.
Ventas: entra a Loteos, elige el loteo y pasa directo a Ventas.

## 5) Sección Lotes (CORREGIDO)
- Se quitó el selector de "Loteo" de los filtros (ya se trabaja sobre el loteo
  activo).
- La "Manzana" ahora está siempre activa.
- El botón "Ver todos los lotes" se movió junto a los filtros.

## 6a) Ventas: no se pierden los datos al salir y volver (CORREGIDO)
Lo que se va cargando en el formulario de Venta queda guardado; si se cambia de
pantalla y se vuelve, los campos siguen como estaban. Al registrar la venta (o
empezar una nueva) el borrador se limpia.

## Precios en dólares (US$)
Todos los precios y montos del sistema se muestran ahora en dólares, con el
signo "US$" (por ejemplo US$ 18.000.000) en lugar del signo de pesos. Afecta a:
panel principal, clientes, ficha del cliente, ventas, reportes y cobranzas.
Aclaración: la cotización del dólar que figura arriba en el encabezado sigue
mostrándose en pesos, porque justamente indica a cuánto está el dólar.
No hay conversión de valores: solo cambió el símbolo y la etiqueta de moneda.

## Recuperar contraseña (Login)
En la pantalla de inicio de sesión ahora hay un enlace "¿Olvidaste tu
contraseña?". Al tocarlo se pide el correo y se manda un mail con un enlace
para crear una contraseña nueva. Ese enlace abre la pantalla "Elegir nueva
contraseña" (dirección /reset-password), donde se escribe la clave nueva y
listo: después se entra al login con el DNI y la clave recién creada.

## Alta de cliente: contraseña por mail
Cuando se da de alta un cliente, el sistema le genera una contraseña
provisoria y se la manda por correo junto con un enlace para que elija su
propia contraseña. El cliente entra al login con su DNI y esa contraseña.
Importante: para que los correos salgan hay que cargar los datos del servidor
de mail (SMTP) en el archivo .env del backend (hay un ejemplo con Gmail
dentro de .env.example). Mientras no estén cargados, el alta funciona igual
pero el correo no se envía.

## Reservas de lotes
Se puede registrar una reserva de un lote tomando una seña en dólares, sin
venderlo del todo. El lote queda en estado "Reservado" y figura en la sección
Reservas (se puede cancelar, con lo que el lote vuelve a estar Libre, o
convertirla en venta). Al concretar la venta de un lote reservado, la seña ya
tomada se descuenta del valor.

## Reservas conectadas con la Venta (ajustes nuevos)
- En "Nueva venta", cuando cargás el DNI del titular, el sistema busca si ese
  cliente tiene una reserva activa. Si el lote está reservado por ESE mismo
  cliente, ahora SÍ se puede elegir (antes quedaba bloqueado). En la lista de
  lotes aparece como "Reservado por este cliente". Los lotes reservados por
  OTRA persona siguen bloqueados.
- Al elegir ese lote, se muestra un aviso verde indicando que el cliente ya
  dejó una seña, y esa seña se descuenta automáticamente como entrega: en el
  resumen aparece la fila "Seña de reserva (ya abonada)" y baja el "Importe
  financiado" (y por lo tanto el valor de las cuotas).
- Al registrar la venta, la reserva queda convertida automáticamente y el
  lote pasa a "Vendido".
- En "Clientes", los clientes que tienen una reserva activa muestran una
  etiqueta verde "Tiene reserva" con el lote reservado.
- En el perfil del cliente (vista del propio cliente) se muestra un aviso
  cuando tiene una reserva activa pendiente de concretar.
- En "Cobranzas", arriba del listado aparece un panel "Reservas pendientes de
  concretar" con los clientes que ya dejaron seña pero todavía no tienen venta
  (por eso aún no generan cuotas para cobrar).

## Nombre del usuario en el encabezado
El encabezado ahora refresca contra el backend el nombre de la persona que
inició sesión, así siempre muestra el nombre real del usuario logueado (y sus
iniciales), aunque el dato guardado en el navegador estuviera incompleto.

## Sobre el mail (importante)
No falta instalar ninguna librería: el envío de correos ya está incorporado.
Los mails (bienvenida del cliente y recuperación de contraseña) no salen
únicamente porque faltan cargar los datos del servidor de correo (SMTP) en el
archivo .env del backend. En cuanto se completan SMTP_HOST, SMTP_USER y
SMTP_PASS, los correos empiezan a enviarse solos.
