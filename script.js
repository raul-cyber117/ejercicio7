// ---------------------------------------------------------------------------
// Estado global de la aplicacion:
// - contacts: lista de contactos en memoria (sin base de datos).
// - editingId: id del contacto que esta en modo edicion.
// ---------------------------------------------------------------------------
const contacts = [];
let editingId = null;

// ---------------------------------------------------------------------------
// Referencias DOM principales.
// ---------------------------------------------------------------------------
const form = document.getElementById("contact-form");
const formTitle = document.getElementById("form-title");
const submitBtn = document.getElementById("submit-btn");
const cancelBtn = document.getElementById("cancel-btn");
const statusMessage = document.getElementById("status-message");
const tableBody = document.getElementById("contact-table-body");
const totalContacts = document.getElementById("total-contacts");
const themeToggleBtn = document.getElementById("theme-toggle");

// ---------------------------------------------------------------------------
// Referencias de los 10 campos solicitados por contacto.
// ---------------------------------------------------------------------------
const fieldRefs = {
  firstName: document.getElementById("first-name"),
  lastName: document.getElementById("last-name"),
  phone: document.getElementById("phone"),
  email: document.getElementById("email"),
  company: document.getElementById("company"),
  position: document.getElementById("position"),
  address: document.getElementById("address"),
  city: document.getElementById("city"),
  category: document.getElementById("category"),
  notes: document.getElementById("notes"),
};

const THEME_STORAGE_KEY = "agenda-theme";

// ---------------------------------------------------------------------------
// Utilidades de datos:
// - createId: crea ids unicos para cada contacto.
// - escapeHtml: evita inyeccion de HTML al renderizar en tabla.
// ---------------------------------------------------------------------------
// Crea un identificador simple para distinguir cada contacto.
const createId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Evita que texto ingresado por el usuario se interprete como HTML en la tabla.
function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

// ---------------------------------------------------------------------------
// Feedback al usuario:
// - showMessage: mensaje en linea bajo el formulario.
// - showSweetAlert: modal con SweetAlert2 con tipo y motivo.
// ---------------------------------------------------------------------------
function showMessage(message, type = "") {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`.trim();
}

function buildAlertHtml(typeLabel, reason) {
  return `
    <p><strong>Tipo de alerta:</strong> ${escapeHtml(typeLabel)}</p>
    <p><strong>Motivo:</strong> ${escapeHtml(reason)}</p>
  `;
}

function showSweetAlert({
  icon,
  title,
  typeLabel,
  reason,
  confirmButtonText = "Entendido",
  showCancelButton = false,
  cancelButtonText = "Cancelar",
  confirmButtonColor = "#0f766e",
}) {
  if (typeof Swal === "undefined") {
    // Si SweetAlert2 no esta disponible, se registra el error sin usar alertas nativas.
    console.error("SweetAlert2 no esta disponible. Revisa la carga del CDN.");
    return Promise.resolve({ isConfirmed: false });
  }

  return Swal.fire({
    icon,
    title,
    html: buildAlertHtml(typeLabel, reason),
    confirmButtonText,
    showCancelButton,
    cancelButtonText,
    confirmButtonColor,
    cancelButtonColor: "#6b7280",
  });
}

function notifyUser(icon, title, typeLabel, reason) {
  const inlineType = icon === "error" ? "error" : icon === "success" ? "success" : "";
  showMessage(reason, inlineType);
  return showSweetAlert({ icon, title, typeLabel, reason });
}

// ---------------------------------------------------------------------------
// Convierte telefono a solo digitos y maximo 8 caracteres.
// Esto se ejecuta mientras el usuario escribe para bloquear simbolos/letras.
// ---------------------------------------------------------------------------
function sanitizePhone(value) {
  return value.replace(/\D/g, "").slice(0, 8);
}

// ---------------------------------------------------------------------------
// Lee los campos del formulario y devuelve un objeto de contacto.
// ---------------------------------------------------------------------------
function getFormData() {
  return {
    firstName: fieldRefs.firstName.value.trim(),
    lastName: fieldRefs.lastName.value.trim(),
    phone: sanitizePhone(fieldRefs.phone.value),
    email: fieldRefs.email.value.trim(),
    company: fieldRefs.company.value.trim(),
    position: fieldRefs.position.value.trim(),
    address: fieldRefs.address.value.trim(),
    city: fieldRefs.city.value.trim(),
    category: fieldRefs.category.value,
    notes: fieldRefs.notes.value.trim(),
  };
}

// ---------------------------------------------------------------------------
// Valida:
// 1) Los 10 campos no vacios.
// 2) Telefono exactamente de 8 digitos.
// ---------------------------------------------------------------------------
function validateContact(data) {
  const values = Object.values(data);
  const hasEmptyField = values.some((value) => value === "");

  if (hasEmptyField) {
    notifyUser(
      "error",
      "Error al registrar contacto",
      "Validacion de formulario",
      "Debes completar los 10 campos obligatorios del contacto."
    );
    return false;
  }

  if (!/^\d{8}$/.test(data.phone)) {
    notifyUser(
      "error",
      "Error en el numero de telefono",
      "Validacion de formato",
      "El telefono debe contener exactamente 8 digitos y no debe incluir letras ni simbolos."
    );
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Restablece el formulario al modo de registro.
// ---------------------------------------------------------------------------
function clearForm() {
  form.reset();
  editingId = null;
  formTitle.textContent = "Registrar contacto";
  submitBtn.textContent = "Guardar contacto";
  cancelBtn.hidden = true;
}

// ---------------------------------------------------------------------------
// Pinta la tabla de contactos con acciones de editar/eliminar.
// ---------------------------------------------------------------------------
function renderContacts() {
  tableBody.innerHTML = "";

  if (contacts.length === 0) {
    tableBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="11">No hay contactos registrados aun.</td>
      </tr>
    `;
    totalContacts.textContent = "0 contactos";
    return;
  }

  const orderedContacts = [...contacts].sort((a, b) => {
    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, "es", {
      sensitivity: "base",
    });
  });

  orderedContacts.forEach((contact) => {
    const safe = {
      firstName: escapeHtml(contact.firstName),
      lastName: escapeHtml(contact.lastName),
      phone: escapeHtml(contact.phone),
      email: escapeHtml(contact.email),
      company: escapeHtml(contact.company),
      position: escapeHtml(contact.position),
      address: escapeHtml(contact.address),
      city: escapeHtml(contact.city),
      category: escapeHtml(contact.category),
      notes: escapeHtml(contact.notes),
    };

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${safe.firstName}</td>
      <td>${safe.lastName}</td>
      <td>${safe.phone}</td>
      <td>${safe.email}</td>
      <td>${safe.company}</td>
      <td>${safe.position}</td>
      <td>${safe.address}</td>
      <td>${safe.city}</td>
      <td><span class="chip">${safe.category}</span></td>
      <td>${safe.notes}</td>
      <td>
        <div class="row-actions">
          <button class="action-btn edit" data-action="edit" data-id="${contact.id}" type="button">Editar</button>
          <button class="action-btn delete" data-action="delete" data-id="${contact.id}" type="button">Eliminar</button>
        </div>
      </td>
    `;
    tableBody.appendChild(row);
  });

  totalContacts.textContent = `${contacts.length} contacto${contacts.length === 1 ? "" : "s"}`;
}

// ---------------------------------------------------------------------------
// Inserta un nuevo contacto.
// ---------------------------------------------------------------------------
function registerContact(data) {
  contacts.push({
    id: createId(),
    ...data,
  });
  notifyUser(
    "success",
    "Contacto registrado",
    "Operacion exitosa",
    "El contacto se guardo correctamente en la agenda."
  );
}

// ---------------------------------------------------------------------------
// Actualiza un contacto existente por id.
// ---------------------------------------------------------------------------
function updateContact(data) {
  const index = contacts.findIndex((contact) => contact.id === editingId);
  if (index === -1) {
    notifyUser(
      "error",
      "Error al actualizar",
      "Contacto inexistente",
      "No se pudo actualizar porque el contacto seleccionado no fue encontrado."
    );
    return false;
  }

  contacts[index] = { id: editingId, ...data };
  notifyUser(
    "success",
    "Contacto actualizado",
    "Operacion exitosa",
    "Los datos del contacto fueron actualizados correctamente."
  );
  return true;
}

// ---------------------------------------------------------------------------
// Evento submit:
// - valida datos
// - registra o actualiza
// - repinta tabla y limpia formulario
// ---------------------------------------------------------------------------
function handleSubmit(event) {
  event.preventDefault();

  const contactData = getFormData();
  fieldRefs.phone.value = contactData.phone;

  if (!validateContact(contactData)) {
    return;
  }

  if (editingId) {
    const updated = updateContact(contactData);
    if (!updated) return;
  } else {
    registerContact(contactData);
  }

  clearForm();
  renderContacts();
}

// ---------------------------------------------------------------------------
// Carga un contacto existente en el formulario para editarlo.
// ---------------------------------------------------------------------------
function startEditing(id) {
  const contact = contacts.find((item) => item.id === id);
  if (!contact) {
    notifyUser(
      "error",
      "Error al editar",
      "Contacto inexistente",
      "No se pudo cargar el contacto porque ya no existe en la lista."
    );
    return;
  }

  editingId = contact.id;
  fieldRefs.firstName.value = contact.firstName;
  fieldRefs.lastName.value = contact.lastName;
  fieldRefs.phone.value = contact.phone;
  fieldRefs.email.value = contact.email;
  fieldRefs.company.value = contact.company;
  fieldRefs.position.value = contact.position;
  fieldRefs.address.value = contact.address;
  fieldRefs.city.value = contact.city;
  fieldRefs.category.value = contact.category;
  fieldRefs.notes.value = contact.notes;

  formTitle.textContent = "Editar contacto";
  submitBtn.textContent = "Actualizar contacto";
  cancelBtn.hidden = false;
  showMessage("Modo edicion activado.", "success");
}

// ---------------------------------------------------------------------------
// Elimina un contacto por id y actualiza la tabla.
// ---------------------------------------------------------------------------
function deleteContact(id) {
  const index = contacts.findIndex((contact) => contact.id === id);
  if (index === -1) {
    notifyUser(
      "error",
      "Error al eliminar",
      "Contacto inexistente",
      "No se encontro el contacto seleccionado para eliminar."
    );
    return;
  }

  contacts.splice(index, 1);

  if (editingId === id) {
    clearForm();
  }

  notifyUser(
    "success",
    "Contacto eliminado",
    "Operacion exitosa",
    "El contacto fue eliminado correctamente de la agenda."
  );
  renderContacts();
}

// ---------------------------------------------------------------------------
// Delegacion de eventos en la tabla para botones Editar/Eliminar.
// ---------------------------------------------------------------------------
async function handleTableAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;

  if (action === "edit") {
    startEditing(id);
    return;
  }

  if (action === "delete") {
    const result = await showSweetAlert({
      icon: "warning",
      title: "Confirmar eliminacion",
      typeLabel: "Confirmacion de borrado",
      reason: "Esta accion eliminara el contacto de forma permanente.",
      confirmButtonText: "Si, eliminar",
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
    });

    if (result.isConfirmed) {
      deleteContact(id);
    }
  }
}

// ---------------------------------------------------------------------------
// Tema claro/oscuro con persistencia en localStorage.
// ---------------------------------------------------------------------------
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggleBtn.textContent = theme === "dark" ? "Modo claro" : "Modo oscuro";
}

function getInitialTheme() {
  const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  if (storedTheme === "light" || storedTheme === "dark") {
    return storedTheme;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const nextTheme = current === "light" ? "dark" : "light";
  applyTheme(nextTheme);
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
}

// ---------------------------------------------------------------------------
// Listeners principales de la aplicacion.
// ---------------------------------------------------------------------------
form.addEventListener("submit", handleSubmit);
tableBody.addEventListener("click", handleTableAction);
themeToggleBtn.addEventListener("click", toggleTheme);

cancelBtn.addEventListener("click", () => {
  clearForm();
  showMessage("Edicion cancelada.");
});

fieldRefs.phone.addEventListener("input", (event) => {
  event.target.value = sanitizePhone(event.target.value);
});

// Carga inicial: aplica tema guardado y dibuja el estado base.
applyTheme(getInitialTheme());
renderContacts();
