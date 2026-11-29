const q = selector => document.querySelector(selector);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

async function startMachine() {
  const { mountScene } = await import("./scene.mjs");
  let three;
  try { three = await import("./vendor/three.module.js"); } catch { /* The mesh has a Canvas renderer. */ }
  mountScene(q("#machine-stage"), { THREE: three });
}
startMachine();

const processSection = q(".process");
const units = [...document.querySelectorAll("[data-unit]")];
const steps = [...document.querySelectorAll(".process-steps li")];
const pipe = q(".diagram-pipeline path");
let scheduled = false;
function drawProcess() {
  scheduled = false;
  const rect = processSection.getBoundingClientRect();
  if (rect.top > innerHeight + 60 || rect.bottom < -60) return;
  const progress = Math.min(1, Math.max(0, (innerHeight * .94 - rect.top) / (innerHeight * .60 + rect.height * .60)));
  const active = Math.min(2, Math.floor(progress * 3));
  steps.forEach((step, i) => step.classList.toggle("current", i === active));
  units.forEach((unit, i) => {
    const stage = reduced.matches ? 1 : Math.min(1, Math.max(0, progress * 2.1 - i * .31));
    const spread = (1 - stage) ** 2;
    unit.setAttribute("transform", "translate(" + ((i - 1) * 41 * spread).toFixed(2) + " " + (spread * (i === 1 ? -30 : 13)).toFixed(2) + ")");
  });
  pipe.style.strokeDasharray = "200";
  pipe.style.strokeDashoffset = reduced.matches ? "0" : String(200 * (1 - progress));
}
function requestProcess() {
  if (!scheduled) { scheduled = true; requestAnimationFrame(drawProcess); }
}
addEventListener("scroll", requestProcess, { passive: true });
addEventListener("resize", requestProcess);
reduced.addEventListener("change", requestProcess);
drawProcess();

const orderForm = q("#order-form");
orderForm.addEventListener("submit", e => {
  e.preventDefault();
  if (!orderForm.reportValidity()) return;
  orderForm.hidden = true;
  const success = q("#form-success");
  success.hidden = false;
  success.focus({ preventScroll: true });
  success.scrollIntoView({ block: "nearest", behavior: "instant" });
});
q("#demo-fields").disabled = false;
q("#form-again").addEventListener("click", () => {
  orderForm.reset();
  q("#form-success").hidden = true;
  orderForm.hidden = false;
  q("#company").focus();
});
for (const id of ["company","spec"]) {
  const field=q("#"+id);
  field.addEventListener("input", () => field.setCustomValidity(field.value && field.value.trim().length < field.minLength ? "Введите текст." : ""));
}
const productsResponse = await fetch(new URL("products.json", import.meta.url));
if (!productsResponse.ok) throw Error("Не удалось загрузить каталог линий.");
const products = await productsResponse.json();
const form = q("#config-form"), parts = q("#parts");
const params = new URLSearchParams(location.search);
const productKey = params.get("product");
if (Object.hasOwn(products, productKey)) form.elements.product.value = productKey;
let product, selected = new Set();
const flatItems = () => product.groups.flatMap(group => group[1]);
const chosenItems = () => flatItems().filter(item => selected.has(item));
function updateResult() {
  const count = selected.size;
  q("#part-count").textContent = count + " из " + flatItems().length;
  q("#result-title").textContent = product.title;
  q("#result-caption").textContent = form.elements.fruit.value + (form.elements.product.value === "juice" ? " · 500 кг/ч" : " · " + product.tag);
  q("#config-note").textContent = count ? product.detail : "Отметьте хотя бы одну позицию оборудования.";
  q("#transfer").disabled = !count;
  q("#download-spec").disabled = !count;
  q("#config-status").textContent = product.title + ". " + form.elements.fruit.value + ". Выбрано позиций: " + count + ".";
}
function buildParts() {
  product = products[form.elements.product.value] || products.juice;
  selected = new Set(flatItems().filter(item => item !== "Косточкоотделитель"));
  parts.replaceChildren();
  for (const [name, items] of product.groups) {
    const group = document.createElement("fieldset");
    const title = document.createElement("legend");
    title.textContent = name;
    group.append(title);
    for (const item of items) {
      const label = document.createElement("label"), input = document.createElement("input");
      input.type = "checkbox"; input.checked = selected.has(item); input.value = item;
      const span = document.createElement("span");
      span.textContent = item + (item === "Косточкоотделитель" ? " (для косточкового сырья)" : "");
      label.append(input,span); group.append(label);
    }
    parts.append(group);
  }
  updateResult();
}
form.addEventListener("change", e => {
  if (e.target.name === "product") buildParts(); else updateResult();
});
parts.addEventListener("change", e => {
  if (e.target.type !== "checkbox") return;
  if (e.target.checked) selected.add(e.target.value); else selected.delete(e.target.value);
  updateResult();
});
q("#config-reset").addEventListener("click", () => {
  form.reset(); form.elements.product.value = "juice"; form.elements.fruit.value = "Яблоки";
  buildParts(); q(".parts-details").open = false;
});
function specification() {
  const lines = [product.title, "Сырьё: " + form.elements.fruit.value,
    form.elements.product.value === "juice" ? "Производительность по каталогу: 500 кг/ч." : product.note,
    "", "Оборудование для обсуждения:", ...chosenItems().map((item, i) => (i+1) + ". " + item)];
  if (selected.has("Вакуумно-выпарная установка") && form.elements.product.value === "juice") lines.push("",product.detail);
  lines.push("","Исходная карточка: " + product.source);
  return lines.join("\n");
}
q("#transfer").addEventListener("click", () => {
  if (!selected.size) return;
  q("#form-success").hidden = true; orderForm.hidden = false;
  q("#spec").value = specification(); q("#spec").setCustomValidity("");
  q("#request").scrollIntoView({behavior:"instant",block:"start"});
  q("#company").focus({preventScroll:true});
});
q("#download-spec").addEventListener("click", () => {
  if (!selected.size) return;
  const blob = new Blob(["\ufeff"+specification()+"\n"],{type:"text/plain;charset=utf-8"});
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "agromash-" + form.elements.product.value + ".txt";
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),1000);
});
buildParts();

