
(function () {
  const medidas = [
    [/^egg[s]?, (whole|raw|cooked)/i, [
      ["Unidad pequeña", 38],
      ["Unidad mediana", 44],
      ["Unidad grande", 50],
      ["Unidad extragrande", 56]
    ]],
    [/^tomato(es)?,.*(raw|red)/i, [
      ["Unidad pequeña", 91],
      ["Unidad mediana", 123],
      ["Unidad grande", 182]
    ]],
    [/^lettuce/i, [
      ["Taza picada (estimada)", 36]
    ]],
    [/^avocado[s]?,/i, [
      ["Unidad mediana (estimada)", 150]
    ]],

[/^coffee.*(brewed|prepared)/i, [
  ["Taza pequeña (150 ml)", 150],
  ["Taza estándar (240 ml)", 240],
  ["Taza grande (300 ml)", 300],
  ["Vaso mediano (250 ml)", 250],
  ["Vaso grande (350 ml)", 350]
]], 
    
    [/tuna.*canned.*drained/i, [
      ["Lata escurrida (ver etiqueta)", 120]
    ]],
    [/^rice,.*cooked/i, [
      ["Taza de arroz cocido", 158]
    ]],
    [/^oil, olive/i, [
      ["Cucharada", 13.5],
      ["Cucharadita", 4.5]
    ]],
    [/^banana[s]?, raw/i, [
      ["Unidad pequeña", 101],
      ["Unidad mediana", 118],
      ["Unidad grande", 136]
    ]],
    [/^apple[s]?, raw/i, [
      ["Unidad pequeña", 149],
      ["Unidad mediana", 182],
      ["Unidad grande", 223]
    ]],
    
[/^milk,.*fluid/i, [
  ["Vaso pequeño (150 ml)", 154.5],
  ["Taza estándar (240 ml)", 247.2],
  ["Vaso mediano (250 ml)", 257.5],
  ["Vaso grande (350 ml)", 360.5],
  ["Medio litro (500 ml)", 515],
  ["Un litro (1000 ml)", 1030]
]],
    
[/^salt,.*(table|iodized)/i, [
  ["1 cucharadita rasa", 6],
  ["1/2 cucharadita", 3],
  ["1/4 cucharadita", 1.5],
  ["1/8 cucharadita", 0.75],
  ["Pizca (estimada)", 0.3]
]],
     
[/^(oats|oatmeal).*(raw|dry|uncooked)/i, [
  ["Cucharada rasa", 5],
  ["Cucharada llena", 8],
  ["Cucharada colmada", 11],
  ["Cuarto de taza", 20],
  ["Media taza", 40],
  ["Taza completa", 80]
]],
    
    [/^bread,.*(white|whole)/i, [
      ["Rebanada (estimada)", 28]
    ]],
    [/^orange[s]?, raw/i, [
      ["Unidad mediana", 131]
    ]],
    [/^carrot[s]?, raw/i, [
      ["Unidad mediana", 61]
    ]]
  ];

  const gramos = $("gramos");
  const panel = document.createElement("div");

  panel.innerHTML = `
    <label>Tipo de porción</label>
    <select id="snPorcion"></select>

    <label>Número de porciones</label>
    <input id="snCantidad" type="number"
      min="0.01" step="any" value="1">

    <label>Gramos por porción (editable)</label>
    <input id="snPeso" type="number"
      min="0.01" step="any" value="100">

    <p id="snEstimacion"
      style="font-weight:bold;color:#145c45"></p>

    <small id="snFuente"></small>
  `;

  gramos.parentNode.insertBefore(panel,
    gramos.previousElementSibling);

  const selector = $("snPorcion");
  const cantidad = $("snCantidad");
  const peso = $("snPeso");

  let opciones = [];
  let revision = 0;
  let estimado = false;

  function calcular() {
    const total = Number(cantidad.value) *
      Number(peso.value);

    gramos.value = Number.isFinite(total)
      && total > 0
      ? Number(total.toFixed(2)) : "";

    $("snEstimacion").textContent =
      "Peso total: " + gramos.value + " g";

    $("snFuente").textContent = estimado
      ? "Peso estimado. Puedes corregirlo."
      : "Peso indicado manualmente.";
  }

  function cargarOpciones() {
    selector.innerHTML = "";

    opciones.forEach((p, i) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = p[0] + " (" + p[1] + " g)";
      selector.appendChild(o);
    });
  }

  function seleccionar() {
    const p = opciones[Number(selector.value)];
    if (!p) return;

    peso.value = p[1];
    estimado = p[2];
    calcular();
  }

  async function actualizarPorciones() {
    const turno = ++revision;
    const a = encontrados[$("resultados").value];

    opciones = [
      ["Peso manual", 100, false],
      ["Peso personalizado por unidad", 100, true]
    ];

    cantidad.value = 1;

    if (a) {
      const coincidencia = medidas.find(
        m => m[0].test(a.nombre)
      );

      if (coincidencia) {
        coincidencia[1].forEach(p => {
          opciones.push([p[0], p[1], true]);
        });
      }

      if (Array.isArray(a.porciones)) {
        opciones.push(...a.porciones);
      }
    }

    cargarOpciones();
    seleccionar();

    if (!a || !navigator.onLine ||
        a.fuente !== "USDA" ||
        Array.isArray(a.porciones)) return;

    try {
      const clave = $("clave").value.trim()
        || "DEMO_KEY";

      const url =
        "https://api.nal.usda.gov/fdc/v1/food/"
        + encodeURIComponent(a.id)
        + "?api_key=" + encodeURIComponent(clave);

      const respuesta = await fetch(url);
      if (!respuesta.ok) return;

      const alimento = await respuesta.json();

      if (turno !== revision) return;

      const nuevas = [];

      (alimento.foodPortions || []).forEach(p => {
        if (Number(p.gramWeight) > 0) {
          const nombre = p.portionDescription ||
            [
              p.amount,
              p.measureUnit?.name,
              p.modifier
            ].filter(Boolean).join(" ");

          nuevas.push([
            nombre + " - USDA",
            Number(p.gramWeight),
            true
          ]);
        }
      });

      a.porciones = nuevas;

      const guardado = cache.find(
        x => x.id === a.id
      );

      if (guardado) {
        guardado.porciones = nuevas;
        guardar();
      }

      const anterior = selector.value;
      opciones.push(...nuevas);
      cargarOpciones();
      selector.value = anterior;

    } catch (error) {
      console.log("Porciones USDA no disponibles");
    }
  }

  selector.addEventListener("change", seleccionar);
  cantidad.addEventListener("input", calcular);

  peso.addEventListener("input", () => {
    estimado = selector.value !== "0";
    calcular();
  });

  gramos.addEventListener("input", () => {
    selector.value = "0";
    cantidad.value = 1;
    peso.value = gramos.value;
    estimado = false;
    calcular();
  });

  $("resultados").addEventListener(
    "change", actualizarPorciones
  );

  const mostrarOriginal = mostrarResultados;

  mostrarResultados = function () {
    mostrarOriginal();
    actualizarPorciones();
  };

  const agregarOriginal = agregar;

  agregar = function () {
    const r = registro();
    const anterior = r.length;

    agregarOriginal();

    if (r.length > anterior) {
      const ultimo = r[r.length - 1];

      ultimo.porcion = {
        nombre: opciones[
          Number(selector.value)
        ]?.[0] || "Peso manual",
        cantidad: Number(cantidad.value),
        gramosPorPorcion: Number(peso.value),
        estimado: estimado
      };

      guardar();
    }
  };

  const renderOriginal = render;

  render = function () {
    renderOriginal();

    const elementos =
      $("lista").querySelectorAll(".item");

    registro().forEach((e, i) => {
      if (!e.porcion || !elementos[i]) return;

      const detalle = document.createElement("small");

      detalle.textContent =
        e.porcion.cantidad + " × " +
        e.porcion.nombre + " | " +
        (e.porcion.estimado
          ? "Peso estimado"
          : "Peso manual");

      elementos[i].appendChild(detalle);
    });
  };

  actualizarPorciones();
  render();

  document.title = "Sinergia Nutricional v0.4";
})();
                         
