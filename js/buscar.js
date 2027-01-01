const municipioSelect = document.getElementById("municipio");
const categoriaSelect = document.getElementById("categoria");
const resultadosDiv = document.getElementById("resultados");
const buscarBtn = document.getElementById("buscarBtn");

// caches locales para poder buscar por nombre sin consultar otra vez al servidor
let municipiosCache = [];
let categoriasCache = [];

function obtenerTokenReporte() {
  const key = "a_la_mano_reporter_token";
  let token = localStorage.getItem(key);

  if (!token) {
    token = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
          const value = Math.random() * 16 | 0;
          return (char === "x" ? value : (value & 0x3 | 0x8)).toString(16);
        });
    localStorage.setItem(key, token);
  }

  return token;
}

async function enviarReportePublicacion(kind, publicationId, button) {
  const reasonOptions = [
    "Estafa o información engañosa",
    "Contenido inapropiado",
    "Servicio no disponible",
    "Información de contacto incorrecta",
    "Otro motivo"
  ];
  const selected = window.prompt(
    `¿Por qué reportas este servicio?\n${reasonOptions
      .map((reason, index) => `${index + 1}. ${reason}`)
      .join("\n")}\n\nEscribe el número del motivo:`
  );
  const reasonIndex = Number(selected) - 1;

  if (selected === null) return;

  if (
    !Number.isInteger(reasonIndex) ||
    reasonIndex < 0 ||
    reasonIndex >= reasonOptions.length
  ) {
    alert("Selecciona un número de motivo válido.");
    return;
  }

  const details = window.prompt(
    "Cuéntanos brevemente qué ocurre (opcional, máximo 500 caracteres):"
  );

  if (details === null) return;

  button.disabled = true;
  button.classList.add("is-loading");
  button.textContent = "Enviando...";

  let data;
  let error;

  try {
    ({ data, error } = await db.rpc("reportar_publicacion", {
      p_kind: kind,
      p_publication_id: publicationId,
      p_reason: reasonOptions[reasonIndex],
      p_details: details.trim().slice(0, 500),
      p_reporter_token: obtenerTokenReporte()
    }));
  } catch (requestError) {
    console.error("Error enviando reporte:", requestError);
    alert("No se pudo enviar el reporte. Inténtalo más tarde.");
    button.disabled = false;
    button.classList.remove("is-loading");
    button.textContent = "Reportar";
    return;
  }

  if (error) {
    console.error("Error enviando reporte:", error);
    alert("No se pudo enviar el reporte. Inténtalo más tarde.");
    button.disabled = false;
    button.classList.remove("is-loading");
    button.textContent = "Reportar";
    return;
  }

  if (!data?.ok) {
    alert(data?.message || "No se pudo enviar el reporte.");
    button.disabled = false;
    button.classList.remove("is-loading");
    button.textContent = "Reportar";
    return;
  }

  if (data?.ok && data?.report_number) {
    const reportNumber =
      `ALM-${String(data.report_number).padStart(6, "0")}`;
    alert(
      `${data.message}\n\nNúmero de reporte: ${reportNumber}\nSi tienes pruebas, envíalas por WhatsApp al +53 58874007 e incluye este número.`
    );
  } else {
    alert(data?.message || "No se pudo enviar el reporte.");
  }
  button.classList.remove("is-loading");
  button.textContent = "Reportado";
}

const MUNICIPIOS_ALEDANOS = {
  "habana vieja": ["centro habana", "plaza de la revolucion", "regla"],
  "centro habana": ["habana vieja", "plaza de la revolucion", "cerro"],
  "plaza de la revolucion": ["centro habana", "habana vieja", "cerro", "10 de octubre"],
  "cerro": ["plaza de la revolucion", "centro habana", "10 de octubre", "marianao", "lisa", "boyeros", "arroyo naranjo"],
  "10 de octubre": ["plaza de la revolucion", "cerro", "arroyo naranjo", "san miguel del padron", "cotorro", "guanabacoa", "regla"],
  "arroyo naranjo": ["cerro", "10 de octubre", "boyeros", "cotorro"],
  "boyeros": ["lisa", "marianao", "cerro", "arroyo naranjo", "cotorro"],
  "lisa": ["marianao", "playa", "cerro", "boyeros"],
  "marianao": ["lisa", "playa", "cerro", "boyeros"],
  "playa": ["lisa", "marianao"],
  "guanabacoa": ["regla", "habana del este", "10 de octubre", "san miguel del padron"],
  "regla": ["guanabacoa", "habana del este", "habana vieja"],
  "habana del este": ["regla", "guanabacoa"],
  "san miguel del padron": ["guanabacoa", "10 de octubre", "cotorro"],
  "cotorro": ["san miguel del padron", "10 de octubre", "arroyo naranjo", "boyeros"]
};

function normalizarMunicipio(nombre) {
  return String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bla\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function cargarMunicipios() {
  if (!municipioSelect) return;

  const { data, error } = await db
    .from("municipalities")
    .select("id, name")
    .eq("active", true)
    .order("name");

  if (error) {
    console.error("Error cargando municipios:", error);
    return;
  }

  municipiosCache = data || [];

  municipioSelect.innerHTML =
    '<option value="">Todos los municipios</option>';

  (municipiosCache).forEach((municipio) => {
    const option = document.createElement("option");
    option.value = municipio.id;
    option.textContent = municipio.name;
    municipioSelect.appendChild(option);
  });
}

async function cargarCategorias() {
  if (!categoriaSelect) return;

  const { data, error } = await db
    .from("categories")
    .select("id, name")
    .eq("active", true)
    .order("name");

  if (error) {
    console.error("Error cargando categorías:", error);
    return;
  }

  categoriasCache = data || [];

  categoriaSelect.innerHTML =
    '<option value="">Todas las categorías</option>';

  (categoriasCache).forEach((categoria) => {
    const option = document.createElement("option");
    option.value = categoria.id;
    option.textContent = categoria.name;
    categoriaSelect.appendChild(option);
  });
}

/* ----------------------------------------------------
   Helpers para aplicar filtros desde la URL
   - acepta category param como id numérico o como nombre/slug
   - hace match insensible y selecciona la opción en el select
   ---------------------------------------------------- */
function getQueryParam(key) {
  try {
    const params = new URLSearchParams(window.location.search);
    const v = params.get(key);
    return v ? v.trim() : null;
  } catch (e) {
    return null;
  }
}

function selectOptionByValue(selectElem, value) {
  if (!selectElem) return false;
  const opt = [...selectElem.options].find(o => String(o.value) === String(value));
  if (opt) {
    selectElem.value = opt.value;
    return true;
  }
  return false;
}

function selectOptionByText(selectElem, text) {
  if (!selectElem || !text) return false;
  const txt = String(text).toLowerCase();
  // Primero intentar coincidencia exacta ignorando mayúsculas
  let opt = [...selectElem.options].find(o => String((o.textContent || o.innerText || "")).toLowerCase() === txt);
  if (opt) {
    selectElem.value = opt.value;
    return true;
  }
  // Luego buscar que contenga la cadena
  opt = [...selectElem.options].find(o => String((o.textContent || o.innerText || "")).toLowerCase().includes(txt));
  if (opt) {
    selectElem.value = opt.value;
    return true;
  }
  return false;
}

/*
 * Aplica los parámetros de la URL (categoria / municipio)
 * - Intenta por id (numérico)
 * - Si no, intenta por nombre (coincidencia insensible)
 * - Si encuentra cualquiera de los dos, selecciona y ejecuta buscarProveedores()
 */
async function applyUrlFiltersAndSearch() {
  const categoriaParam = getQueryParam("categoria");
  const municipioParam = getQueryParam("municipio");

  let didSelect = false;

  // Manejo categoria
  if (categoriaParam && categoriaSelect) {
    // si es número, intenta seleccionar por id
    if (/^\d+$/.test(categoriaParam)) {
      didSelect = selectOptionByValue(categoriaSelect, categoriaParam) || didSelect;
    } else {
      // intentar match en cache (nombre)
      didSelect = selectOptionByText(categoriaSelect, categoriaParam) || didSelect;

      // si no está en las opciones, intentar buscar en la API (comodín por si se pasó slug)
      if (!didSelect) {
        try {
          const { data: catData, error: catErr } = await db
            .from("categories")
            .select("id, name")
            .ilike("name", `%${categoriaParam}%`)
            .limit(1);

          if (!catErr && catData && catData.length > 0) {
            selectOptionByValue(categoriaSelect, catData[0].id);
            didSelect = true;
          }
        } catch (e) {
          // no crítico
          console.error("Error buscando categoría por nombre:", e);
        }
      }
    }
  }

  // Manejo municipio (mismo enfoque)
  if (municipioParam && municipioSelect) {
    if (/^\d+$/.test(municipioParam)) {
      didSelect = selectOptionByValue(municipioSelect, municipioParam) || didSelect;
    } else {
      didSelect = selectOptionByText(municipioSelect, municipioParam) || didSelect;

      if (!didSelect) {
        try {
          const { data: munData, error: munErr } = await db
            .from("municipalities")
            .select("id, name")
            .ilike("name", `%${municipioParam}%`)
            .limit(1);

          if (!munErr && munData && munData.length > 0) {
            selectOptionByValue(municipioSelect, munData[0].id);
            didSelect = true;
          }
        } catch (e) {
          console.error("Error buscando municipio por nombre:", e);
        }
      }
    }
  }

  // Si se aplicó algún filtro desde URL, ejecutamos búsqueda automáticamente
  if (didSelect) {
    // Si hay un botón buscar que prevenga el submit normal, llamamos a buscarProveedores()
    await buscarProveedores();
  }
}

/* ----------------------------------------------------
   Render / registrar impresiones / buscarProveedores
   (no cambié la lógica principal, solo reutilizo las funciones originales)
   ---------------------------------------------------- */

function renderResultados(proveedores, alcance = null) {
  if (!resultadosDiv) return;

  resultadosDiv.innerHTML = "";

  if (alcance) {
    const aviso = document.createElement("div");
    aviso.className = "search-scope-message";
    aviso.textContent = alcance;
    resultadosDiv.appendChild(aviso);
  }

  proveedores.forEach((proveedor) => {
    const tarjeta = document.createElement("article");
    tarjeta.className = "card";

    const categoria =
      proveedor.categories?.name || "Sin categoría";

    const municipio =
      proveedor.municipalities?.name || "Sin municipio";

    const descripcion =
      proveedor.description || "Sin descripción";

    const telefono = proveedor.phone || "";
    const whatsapp = proveedor.whatsapp || "";
    const whatsappNumero = whatsapp.replace(/\D/g, "");

    tarjeta.innerHTML = `
      <h3>${escapeHtml(proveedor.name || "Sin nombre")}</h3>

      <div class="meta">
        ${escapeHtml(categoria)} · ${escapeHtml(municipio)}
      </div>

      <div class="badge">
        ${escapeHtml(proveedor.availability || "Disponible")}
      </div>

      <p>${escapeHtml(descripcion.slice(0, 140))}</p>

      <div class="meta">
        📞 ${escapeHtml(telefono || "Sin teléfono")}
      </div>

      <div class="card-actions">
        <a
          class="small-btn primary btn-phone"
          href="${telefono ? `tel:${encodeURIComponent(telefono)}` : "#"}"
          data-provider-id="${escapeHtml(proveedor.id)}"
          data-phone="${escapeHtml(telefono)}">
          Llamar
        </a>

        <a
          class="small-btn green btn-whatsapp"
          href="${
            whatsappNumero
              ? `https://wa.me/${whatsappNumero}`
              : "#"
          }"
          target="_blank"
          rel="noopener noreferrer"
          data-provider-id="${escapeHtml(proveedor.id)}">
          WhatsApp
        </a>
        <button
          type="button"
          class="small-btn primary report-publication-btn"
          data-report-kind="service"
          data-publication-id="${escapeHtml(proveedor.id)}">
          Reportar
        </button>
      </div>
    `;

    resultadosDiv.appendChild(tarjeta);
  });
}

async function registrarImpresiones(proveedores) {
  if (typeof window.registrarEvento !== "function") {
    console.error(
      "No se cargó analytics.js antes de buscar.js."
    );
    return;
  }

  const searchTerm = [
    municipioSelect?.value || "",
    categoriaSelect?.value || ""
  ]
    .filter(Boolean)
    .join(" - ");

  const promesas = proveedores
    .filter((proveedor) => proveedor.id)
    .map((proveedor) =>
      window.registrarEvento(
        proveedor.id,
        "search_impression",
        {
          source: "buscar",
          search_term: searchTerm
        }
      )
    );

  const resultados = await Promise.allSettled(promesas);

  resultados.forEach((resultado) => {
    if (resultado.status === "rejected") {
      console.error(
        "Error registrando aparición:",
        resultado.reason
      );
    }
  });
}

async function buscarProveedores() {
  if (!resultadosDiv) return;

  const municipioId = municipioSelect?.value || "";
  const categoriaId = categoriaSelect?.value || "";
  const municipioSeleccionado = municipiosCache.find(
    (municipio) => String(municipio.id) === String(municipioId)
  );

  resultadosDiv.innerHTML =
    "<div class='empty loading-state' role='status'><span class='loading-spinner' aria-hidden='true'></span><span>Buscando servicios...</span></div>";

  const construirConsulta = () => {
    let query = db
      .from("providers")
      .select(`
        id,
        name,
        phone,
        whatsapp,
        availability,
        description,
        schedule,
        status,
        expires_at,
        municipality_id,
        category_id,
        categories ( name ),
        municipalities ( name )
      `)
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString());

    if (categoriaId) {
      query = query.eq("category_id", categoriaId);
    }

    return query;
  };

  const ejecutarConsulta = async (municipalityFilter) => {
    let query = construirConsulta();

    if (municipalityFilter?.ids) {
      query = query.in("municipality_id", municipalityFilter.ids);
    } else if (municipalityFilter?.id) {
      query = query.eq("municipality_id", municipalityFilter.id);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  };

  let proveedores = [];
  let alcance = null;

  try {
    if (municipioId) {
      proveedores = await ejecutarConsulta({ id: municipioId });

      if (proveedores.length === 0 && municipioSeleccionado) {
        const nombreMunicipio = normalizarMunicipio(municipioSeleccionado.name);
        const nombresAledanos = MUNICIPIOS_ALEDANOS[nombreMunicipio] || [];
        const municipiosAledanos = municipiosCache.filter((municipio) => {
          const nombre = normalizarMunicipio(municipio.name);
          return nombresAledanos.includes(nombre);
        });
        const idsAledanos = municipiosAledanos
          .map((municipio) => municipio.id)
          .filter((id) => String(id) !== String(municipioId));

        if (idsAledanos.length > 0) {
          proveedores = await ejecutarConsulta({ ids: idsAledanos });
        }

        if (proveedores.length > 0) {
          alcance = `No encontramos coincidencias en ${municipioSeleccionado.name}. Mostrando servicios cercanos.`;
        }
      }

      if (proveedores.length === 0) {
        proveedores = await ejecutarConsulta(null);

        if (proveedores.length > 0) {
          alcance = `No encontramos coincidencias en ${municipioSeleccionado?.name || "el municipio seleccionado"} ni en municipios cercanos. Mostrando servicios en toda La Habana.`;
        }
      }
    } else {
      proveedores = await ejecutarConsulta(null);
    }
  } catch (error) {
    console.error("Error buscando proveedores:", error);

    resultadosDiv.innerHTML =
      "<div class='empty'>Hubo un error al buscar servicios.</div>";

    return;
  }

  if (proveedores.length === 0) {
    resultadosDiv.innerHTML =
      "<div class='empty'>No hay servicios disponibles con esos filtros.</div>";

    return;
  }

  // Primero muestra los resultados.
  renderResultados(proveedores, alcance);

  // Luego registra una aparición por proveedor.
  await registrarImpresiones(proveedores);
}

/* ----------------------------------------------------
   Event listeners y arranque
   ---------------------------------------------------- */

if (buscarBtn) {
  buscarBtn.addEventListener("click", async (event) => {
    event.preventDefault();
    await buscarProveedores();
  });
}

if (resultadosDiv) {
  resultadosDiv.addEventListener("click", async (event) => {
    const reportButton =
      event.target.closest(".report-publication-btn");

    if (reportButton) {
      await enviarReportePublicacion(
        reportButton.dataset.reportKind,
        reportButton.dataset.publicationId,
        reportButton
      );
      return;
    }

    const phoneButton = event.target.closest(".btn-phone");
    const whatsappButton = event.target.closest(".btn-whatsapp");

    if (!phoneButton && !whatsappButton) {
      return;
    }

    const boton = phoneButton || whatsappButton;
    const providerId = boton.dataset.providerId;

    if (!providerId) {
      console.error("El botón no tiene data-provider-id.");
      return;
    }

    if (typeof window.registrarEvento !== "function") {
      console.error("No existe registrarEvento().");
    } else if (phoneButton) {
      await window.registrarEvento(
        providerId,
        "phone_click",
        {
          source: "buscar"
        }
      );
    } else if (whatsappButton) {
      await window.registrarEvento(
        providerId,
        "whatsapp_click",
        {
          source: "buscar"
        }
      );
    }

    // La estadística se intenta registrar antes de continuar.
    if (phoneButton) {
      const phone = phoneButton.dataset.phone || "";

      if (phone) {
        window.location.href = `tel:${phone}`;
      } else {
        alert("Este proveedor no tiene teléfono registrado.");
      }

      return;
    }

    if (whatsappButton) {
      const whatsappUrl = whatsappButton.href;

      if (whatsappUrl && whatsappUrl !== "#") {
        window.open(
          whatsappUrl,
          "_blank",
          "noopener,noreferrer"
        );
      } else {
        alert("Este proveedor no tiene WhatsApp registrado.");
      }
    }
  });
}

/* inicialización: carga selects y aplica filtros desde URL */
async function init() {
  if (
    !municipioSelect ||
    !categoriaSelect ||
    !resultadosDiv
  ) {
    console.error(
      "Faltan elementos HTML: municipio, categoria o resultados."
    );
    return;
  }

  await Promise.all([
    cargarMunicipios(),
    cargarCategorias()
  ]);

  // Después de llenar selects, revisa parámetros URL y, si aplica, selecciona
  // opciones y ejecuta búsqueda automáticamente.
  await applyUrlFiltersAndSearch();
}

init();