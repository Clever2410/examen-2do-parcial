/* app.js - IndexedDB CRUD para Clientes y Pedidos
   Base: ElBuenPaladarDB (v1)
   Relación: pedidos.clienteId -> clientes.id
*/

const DB_NAME = 'ElBuenPaladarDB';
const DB_VER = 1;
let db = null;

/* abrir DB */
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = function(e) {
      db = e.target.result;
      if (!db.objectStoreNames.contains('clientes')) {
        db.createObjectStore('clientes', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('pedidos')) {
        const store = db.createObjectStore('pedidos', { keyPath: 'id', autoIncrement: true });
        store.createIndex('clienteId', 'clienteId', { unique: false });
      }
    };
    req.onsuccess = function(e) {
      db = e.target.result;
      resolve(db);
    };
    req.onerror = function(e) {
      reject(e.target.error);
    };
  });
}

/* helper: transaction store */
function tx(storeName, mode='readonly') {
  return db.transaction(storeName, mode).objectStore(storeName);
}

/* CRUD Clientes */
function addCliente(c) {
  return new Promise((res, rej) => {
    const store = tx('clientes', 'readwrite');
    const rq = store.add(c);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function getAllClientes() {
  return new Promise((res, rej) => {
    const store = tx('clientes');
    const rq = store.getAll();
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function updateCliente(c) {
  return new Promise((res, rej) => {
    const store = tx('clientes', 'readwrite');
    const rq = store.put(c);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function deleteCliente(id) {
  return new Promise((res, rej) => {
    const store = tx('clientes', 'readwrite');
    const rq = store.delete(id);
    rq.onsuccess = () => res();
    rq.onerror = () => rej(rq.error);
  });
}

/* CRUD Pedidos */
function addPedido(p) {
  return new Promise((res, rej) => {
    const store = tx('pedidos', 'readwrite');
    const rq = store.add(p);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function getAllPedidos() {
  return new Promise((res, rej) => {
    const store = tx('pedidos');
    const rq = store.getAll();
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function updatePedido(p) {
  return new Promise((res, rej) => {
    const store = tx('pedidos', 'readwrite');
    const rq = store.put(p);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
function deletePedido(id) {
  return new Promise((res, rej) => {
    const store = tx('pedidos', 'readwrite');
    const rq = store.delete(id);
    rq.onsuccess = () => res();
    rq.onerror = () => rej(rq.error);
  });
}

/* eliminar pedidos relacionados a cliente */
function deletePedidosByCliente(clienteId){
  return new Promise((res, rej) => {
    const trans = db.transaction('pedidos', 'readwrite');
    const store = trans.objectStore('pedidos');
    const idx = store.index('clienteId');
    const range = IDBKeyRange.only(clienteId);
    const cursorReq = idx.openCursor(range);
    cursorReq.onsuccess = function(e) {
      const cursor = e.target.result;
      if(cursor) {
        store.delete(cursor.primaryKey);
        cursor.continue();
      } else {
        res();
      }
    };
    cursorReq.onerror = () => rej(cursorReq.error);
  });
}

/* UI helpers */
const qs = sel => document.querySelector(sel);

function escapeHtml(s){ return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

/* Render clientes into table and select */
async function renderClientes(){
  const clientes = await getAllClientes();
  const tbody = qs('#clientesTable tbody');
  tbody.innerHTML = '';
  const select = qs('#pedidoCliente');
  select.innerHTML = '<option value="">-- Selecciona cliente --</option>';

  clientes.forEach(c => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(c.nombre)}</td>
      <td>${escapeHtml(c.telefono || '')}</td>
      <td>
        <button class="btn small" data-edit-cliente="${c.id}">Editar</button>
        <button class="btn ghost small" data-delete-cliente="${c.id}">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);

    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.nombre;
    select.appendChild(opt);
  });
}

/* Render pedidos showing client name */
async function renderPedidos(){
  const pedidos = await getAllPedidos();
  const clientes = await getAllClientes();
  const tbody = qs('#pedidosTable tbody');
  tbody.innerHTML = '';
  const map = new Map(clientes.map(c => [c.id, c]));

  pedidos.forEach(p => {
    const tr = document.createElement('tr');
    const cname = map.get(p.clienteId) ? map.get(p.clienteId).nombre : '—';
    tr.innerHTML = `
      <td>${escapeHtml(cname)}</td>
      <td>${escapeHtml(p.descripcion)}</td>
      <td>Bs ${Number(p.precio).toFixed(2)}</td>
      <td>
        <button class="btn small" data-edit-pedido="${p.id}">Editar</button>
        <button class="btn ghost small" data-delete-pedido="${p.id}">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/* Refresh both */
async function refreshAll(){
  await renderClientes();
  await renderPedidos();
}

/* Form handlers & delegated buttons */
function setupForms(){
  // Cliente form
  const cf = qs('#clienteForm');
  cf.addEventListener('submit', async e => {
    e.preventDefault();
    const id = qs('#clienteId').value;
    const nombre = qs('#clienteNombre').value.trim();
    const telefono = qs('#clienteTelefono').value.trim();
    if(!nombre) return alert('Ingrese nombre del cliente');
    if(id){
      await updateCliente({ id: Number(id), nombre, telefono });
      qs('#clienteId').value = '';
      qs('#clienteGuardar').textContent = 'Agregar Cliente';
    } else {
      await addCliente({ nombre, telefono });
    }
    cf.reset();
    await refreshAll();
  });
  qs('#clienteReset').addEventListener('click', () => {
    cf.reset();
    qs('#clienteId').value = '';
    qs('#clienteGuardar').textContent = 'Agregar Cliente';
  });

  // Pedido form
  const pf = qs('#pedidoForm');
  pf.addEventListener('submit', async e => {
    e.preventDefault();
    const id = qs('#pedidoId').value;
    const clienteId = Number(qs('#pedidoCliente').value || 0);
    const descripcion = qs('#pedidoDescripcion').value.trim();
    const precio = Number(qs('#pedidoPrecio').value);
    if(!clienteId) return alert('Selecciona un cliente');
    if(!descripcion) return alert('Agrega descripción');
    if(isNaN(precio) || precio < 0) return alert('Precio inválido');
    if(id){
      await updatePedido({ id: Number(id), clienteId, descripcion, precio });
      qs('#pedidoId').value = '';
      qs('#pedidoGuardar').textContent = 'Agregar Pedido';
    } else {
      await addPedido({ clienteId, descripcion, precio });
    }
    pf.reset();
    await refreshAll();
  });
  qs('#pedidoReset').addEventListener('click', () => {
    pf.reset();
    qs('#pedidoId').value = '';
    qs('#pedidoGuardar').textContent = 'Agregar Pedido';
  });

  // Delegated events clientes table
  qs('#clientesTable').addEventListener('click', async (e) => {
    const editId = e.target.getAttribute('data-edit-cliente');
    const delId = e.target.getAttribute('data-delete-cliente');
    if(editId){
      const req = tx('clientes').get(Number(editId));
      req.onsuccess = () => {
        const c = req.result;
        qs('#clienteId').value = c.id;
        qs('#clienteNombre').value = c.nombre;
        qs('#clienteTelefono').value = c.telefono || '';
        qs('#clienteGuardar').textContent = 'Actualizar Cliente';
      };
    } else if(delId){
      if(confirm('Eliminar cliente y sus pedidos relacionados?')){
        const idNum = Number(delId);
        await deleteCliente(idNum);
        await deletePedidosByCliente(idNum);
        await refreshAll();
      }
    }
  });

  // Delegated events pedidos table
  qs('#pedidosTable').addEventListener('click', async (e) => {
    const editId = e.target.getAttribute('data-edit-pedido');
    const delId = e.target.getAttribute('data-delete-pedido');
    if(editId){
      const req = tx('pedidos').get(Number(editId));
      req.onsuccess = () => {
        const p = req.result;
        qs('#pedidoId').value = p.id;
        qs('#pedidoCliente').value = p.clienteId;
        qs('#pedidoDescripcion').value = p.descripcion;
        qs('#pedidoPrecio').value = p.precio;
        qs('#pedidoGuardar').textContent = 'Actualizar Pedido';
      };
    } else if(delId){
      if(confirm('Eliminar pedido?')){
        await deletePedido(Number(delId));
        await refreshAll();
      }
    }
  });
}

/* Init */
(async function init(){
  try {
    await openDB();
    setupForms();
    await refreshAll();

    // seed small demo if empty
    const clientes = await getAllClientes();
    const pedidos = await getAllPedidos();
    if(clientes.length === 0 && pedidos.length === 0){
      await addCliente({ nombre: 'Juan', telefono: '700-11111' });
      await addCliente({ nombre: 'María', telefono: '700-22222' });
      await addPedido({ clienteId: 1, descripcion: 'Chorrillana grande', precio: 80 });
      await addPedido({ clienteId: 2, descripcion: 'Salchipapas mixta', precio: 45 });
      await refreshAll();
    }
  } catch(err){
    console.error('DB error', err);
    alert('Error inicializando la base de datos: ' + (err.message || err));
  }
})();

