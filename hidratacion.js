
(function () {
  const ID_AGUA = 1051;
  const CLAVE_META = "sn_meta_agua_v5";

  const panel = document.createElement("section");

  panel.innerHTML = `
    <h2>Hidratación diaria</h2>

    <h3 id="snAguaTotal"
      style="color:#2385b5"></h3>

    <progress id="snAguaBarra"
      style="accent-color:#2385b5"></progress>

    <p id="snAguaProgreso"></p>

    <div id="snAguaDetalle"></div>

    <label>Objetivo de agua total (ml)</label>
    <input id="snMetaAgua" type="number"
      min="1" step="any">

    <button id="snGuardarMeta">
      Guardar objetivo
    </button>

    <button id="snMetaAuto">
      Usar referencia automática
    </button>

    <h3>Registrar agua natural</h3>

    <label>Tipo de recipiente</label>
    <select id="snRecipiente">
      <option value="150">Vaso pequeño</option>
      <option value="250" selected>Vaso mediano</option>
      <option value="350">Vaso grande</option>
      <option value="240">Taza estándar</option>
      <option value="500">Botella de 500 ml</option>
      <option value="750">Botella de 750 ml</option>
      <option value="1000">Botella de 1 litro</option>
      <option value="100">Personalizado</option>
    </select>

    <label>Mililitros por recipiente</label>
    <input id="snVolumen" type="number"
      min="1" step="any" value="250">

    <label>Número de recipientes</label>
    <input id="snUnidadesAgua" type="number"
      min="0.01" step="any" value="1">

    <p id="snVolumenTotal"></p>

    <button id="snRegistrarAgua">
      Registrar agua
    </button>

    <small>
      El agua total incluye alimentos y bebidas.
      Las referencias son orientativas y las
      necesidades varían según actividad,
      temperatura y sudoración.
    </small>
  `;

  const destino = $("macros").closest("section");
  destino.before(panel);

  if (!nutrientes.some(n => n[0] === ID_AGUA)) {
    nutrientes.push([
      ID_AGUA, "Agua", "g", "macro"
    ]);
  }

  function metaAgua() {
    const personalizada = Number(
      localStorage.getItem(CLAVE_META)
    );

    if (personalizada > 0 &&
        Number.isFinite(personalizada)) {
      return personalizada;
    }

    return $("sexo").value === "m"
      ? 3700 : 2700;
  }

  const metasOriginal = metas;

  metas = function () {
    const m = metasOriginal();

    if (m) m[ID_AGUA] = metaAgua();

    return m;
  };

  function categoria(a) {
    const nombre = normalizar(a.nombre || "");

    if (a.id === "sn-agua-natural" ||
        /^water, (tap|bottled|municipal|mineral)/i
          .test(nombre)) {
      return "directa";
    }

    if (/^(coffee|tea|milk|beverage|juice|water)\b/i
          .test(nombre) &&
        !/powder|dry|instant.*dry|condensed|evaporated/i
          .test(nombre)) {
      return "bebidas";
    }

    return "alimentos";
  }

  function actualizarAgua() {
    const totales = {
      directa: 0,
      bebidas: 0,
      alimentos: 0
    };

    let incompletos = 0;

    registro().forEach(e => {
      const v = e.alimento.id === "sn-agua-natural"
  ? 100
  : e.alimento.valores?.[ID_AGUA];

      if (typeof v === "number" &&
          Number.isFinite(v) && v >= 0) {

        const aporte = v * e.g / 100;

        totales[categoria(e.alimento)] += aporte;

      } else {
        incompletos++;
      }
    });

    const total = totales.directa +
      totales.bebidas + totales.alimentos;

    const objetivo = metaAgua();

    $("snAguaTotal").textContent =
      (total / 1000).toFixed(2) +
      " / " +
      (objetivo / 1000).toFixed(2) + " L";

    $("snAguaBarra").max = objetivo;
    $("snAguaBarra").value = total;

    $("snAguaProgreso").textContent =
      (total / objetivo * 100).toFixed(1) +
      "% de la referencia" +
      (incompletos ? " (datos parciales)" : "");

    $("snAguaDetalle").innerHTML = `
      <p>Agua directa:
        ${Math.round(totales.directa)} ml</p>

      <p>Agua de bebidas:
        ${Math.round(totales.bebidas)} ml</p>

      <p>Agua de alimentos:
        ${Math.round(totales.alimentos)} ml</p>

      <small>
        ${incompletos
          ? incompletos +
            " registros sin datos de agua."
          : "Sin datos de agua faltantes."}
      </small>
    `;

    $("snMetaAgua").value = objetivo;
  }

  function volumenTotal() {
    return Number($("snVolumen").value) *
      Number($("snUnidadesAgua").value);
  }

  function actualizarVolumen() {
    const ml = volumenTotal();

    $("snVolumenTotal").textContent =
      Number.isFinite(ml) && ml > 0
        ? "Volumen total: " +
          ml.toFixed(1) + " ml"
        : "Introduce una cantidad válida";
  }

  $("snRecipiente").onchange = function () {
    $("snVolumen").value = this.value;
    actualizarVolumen();
  };

  $("snVolumen").oninput = actualizarVolumen;
  $("snUnidadesAgua").oninput = actualizarVolumen;

  $("snGuardarMeta").onclick = function () {
    const m = Number($("snMetaAgua").value);

    if (!Number.isFinite(m) || m <= 0) {
      alert("Introduce un objetivo válido");
      return;
    }

    localStorage.setItem(CLAVE_META, String(m));
    render();
  };

  $("snMetaAuto").onclick = function () {
    localStorage.removeItem(CLAVE_META);
    render();
  };

  $("snRegistrarAgua").onclick = function () {
    const ml = volumenTotal();

    if (!Number.isFinite(ml) || ml <= 0 ||
        Number($("snVolumen").value) <= 0 ||
        Number($("snUnidadesAgua").value) <= 0 ||
        !$("fecha").value) {
      alert("Revisa la fecha y la cantidad");
      return;
    }

    const agua = {
      id: "sn-agua-natural",
      nombre: "Agua natural",
      fuente: "Registro local",
      valores: {
        1051: 100,
        1008: 0,
        1003: 0,
        1004: 0,
        1005: 0,
        1079: 0
      }
    };

    registro().push({
      alimento: agua,
      g: ml,
      comida: $("comida").value
    });

    guardar();
    render();
  };

  const renderOriginal = render;

  render = function () {
    renderOriginal();

    // Evitar mostrar el agua dos veces.
    const bloques = $("macros").children;

    for (const b of Array.from(bloques)) {
      if (b.querySelector("b")?.textContent
          === "Agua") {
        b.remove();
      }
    }

    actualizarAgua();
  };

  $("fecha").onchange = render;
  $("sexo").onchange = render;

  actualizarVolumen();
  render();

  document.title = "Sinergia Nutricional v0.5";
})();
