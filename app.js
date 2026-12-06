const menu = window.MENU_CONFIG;
const choiceInputs = [];
const totalOutput = document.querySelector('#total');
const progress = document.querySelector('#points-progress');
const status = document.querySelector('#score-status');
const clusterGoal = document.querySelector('#goal-cluster');
const deliveryGoal = document.querySelector('#goal-delivery');
const pointsGoal = document.querySelector('#goal-points');
const selectedList = document.querySelector('#selected-list');
const itemCount = document.querySelector('#item-count');
const resetButton = document.querySelector('#reset-button');
const vectorOutput = document.querySelector('#deployment-vector');
const copyButton = document.querySelector('#copy-vector');
const copyStatus = document.querySelector('#copy-status');
const loadVectorButton = document.querySelector('#load-vector');
const vectorInputStatus = document.querySelector('#vector-input-status');
let generatedVector = '';

function renderChoice(group, option, required = false) {
  const label = document.createElement('label');
  label.className = `option-card${required ? ' required-addon-card' : ''}`;

  const input = document.createElement('input');
  input.className = `choice-input${required ? ' required-choice' : ''}`;
  input.type = group === 'cluster' || group === 'delivery' ? 'radio' : 'checkbox';
  input.name = group;
  input.value = option.value;
  input.required = group === 'cluster' || group === 'delivery';
  input.dataset.label = option.label;
  input.dataset.vector = option.vector;
  input.dataset.points = String(option.points);
  if (required) {
    input.checked = true;
    input.disabled = true;
  }
  choiceInputs.push(input);

  const content = document.createElement('span');
  content.className = 'option-content';

  const top = document.createElement('span');
  top.className = 'option-top';

  const icon = document.createElement('span');
  icon.className = 'option-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = option.icon;
  top.append(icon);

  const points = document.createElement('span');
  points.className = 'points';
  points.append(document.createTextNode(`${option.points} `));
  const pointsLabel = document.createElement('small');
  pointsLabel.textContent = 'points';
  points.append(pointsLabel);
  top.append(points);
  content.append(top);

  const title = document.createElement('span');
  title.className = 'option-title';
  title.textContent = option.title;
  content.append(title);

  const description = document.createElement('span');
  description.className = 'option-description';
  if (required) {
    const requiredTag = document.createElement('span');
    requiredTag.className = 'required-tag';
    requiredTag.textContent = 'REQUIRED';
    description.append(requiredTag, document.createTextNode(` ${option.description}`));
  } else {
    description.textContent = option.description;
  }
  content.append(description);

  label.append(input, content);
  return label;
}

function renderMenu() {
  const groups = [
    ['#cluster-options', 'cluster', menu.clusters],
    ['#delivery-options', 'delivery', menu.deliveryMethods],
    ['#required-options', 'required-addon', menu.requiredItems, true],
    ['#addon-options', 'addon', menu.addons],
  ];

  for (const [selector, group, options, required = false] of groups) {
    const container = document.querySelector(selector);
    for (const option of options) {
      container.append(renderChoice(group, option, required));
    }
  }

  for (const input of choiceInputs) {
    input.addEventListener('change', updateCalculator);
  }
}

function getSelectedChoices() {
  return choiceInputs.filter((choice) => choice.checked);
}

function updateCalculator() {
  const selected = getSelectedChoices();
  const total = selected.reduce((sum, choice) => sum + Number(choice.dataset.points), 0);
  const cluster = selected.find((choice) => choice.name === 'cluster');
  const delivery = selected.find((choice) => choice.name === 'delivery');
  const addons = selected
    .filter((choice) => choice.name === 'addon')
    .map((choice) => choice.dataset.vector);

  totalOutput.value = String(total);
  totalOutput.textContent = String(total);
  progress.value = Math.min(total, menu.targetPoints);
  itemCount.textContent = String(selected.length);
  const vectorReady = Boolean(cluster && delivery && total >= menu.targetPoints);
  generatedVector = vectorReady
    ? `${menu.vectorPrefix}:${menu.vectorVersion}/CL:${cluster.dataset.vector}/DEL:${delivery.dataset.vector}/REQ:${menu.requiredItems.map((item) => item.vector).join(',')}/ADD:${addons.join(',') || 'NONE'}/PTS:${total}`
    : '';
  vectorOutput.value = generatedVector;
  copyButton.disabled = !vectorReady;
  loadVectorButton.disabled = !generatedVector;
  clusterGoal.checked = Boolean(cluster);
  deliveryGoal.checked = Boolean(delivery);
  pointsGoal.checked = total >= menu.targetPoints;
  copyStatus.textContent = '';
  selectedList.replaceChildren();

  if (selected.length === 0) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'empty-selection';
    emptyItem.textContent = 'Your choices will appear here.';
    selectedList.append(emptyItem);
  } else {
    for (const choice of selected) {
      const item = document.createElement('li');
      const label = document.createElement('span');
      const points = document.createElement('span');
      label.textContent = choice.dataset.label;
      points.textContent = `${choice.dataset.points} pts`;
      item.append(label, points);
      selectedList.append(item);
    }
  }

  status.classList.remove('is-target-reached');
  if (!cluster || !delivery) {
    const missing = [];
    if (!cluster) missing.push('a cluster');
    if (!delivery) missing.push('a delivery method');
    status.textContent = `Choose ${missing.join(' and ')} to complete your core selections.`;
  } else if (total >= menu.targetPoints) {
    status.textContent = total === menu.targetPoints
      ? `${menu.targetPoints} points reached — target met!`
      : `Above ${menu.targetPoints} points — target met!`;
    status.classList.add('is-target-reached');
  } else {
    const remaining = menu.targetPoints - total;
    status.textContent = `${remaining} ${remaining === 1 ? 'point' : 'points'} below ${menu.targetPoints}. Add options to reach the target.`;
  }
}

function getVectorChoices(vector) {
  const prefix = menu.vectorPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const version = menu.vectorVersion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${prefix}:${version}/CL:([A-Z_]+)/DEL:([A-Z_]+)/REQ:([^/]+)/ADD:([^/]+)/PTS:(\\d+)$`);
  const match = pattern.exec(vector);
  if (!match) return { error: 'Vector format is invalid or unsupported.' };

  const expectedRequired = menu.requiredItems.map((item) => item.vector).join(',');
  if (match[3] !== expectedRequired) return { error: 'The vector must include all required items.' };

  const cluster = choiceInputs.find((choice) => choice.name === 'cluster' && choice.dataset.vector === match[1]);
  const delivery = choiceInputs.find((choice) => choice.name === 'delivery' && choice.dataset.vector === match[2]);
  if (!cluster || !delivery) return { error: 'The vector contains an unknown cluster or delivery option.' };

  const addonCodes = match[4] === 'NONE' ? [] : match[4].split(',');
  if (addonCodes.length !== new Set(addonCodes).size) return { error: 'The vector contains a duplicate add-on.' };
  const addons = addonCodes.map((code) => choiceInputs.find((choice) => choice.name === 'addon' && choice.dataset.vector === code));
  if (addons.some((addon) => !addon)) return { error: 'The vector contains an unknown add-on.' };

  const selected = [
    cluster,
    delivery,
    ...choiceInputs.filter((choice) => choice.classList.contains('required-choice')),
    ...addons,
  ];
  const points = selected.reduce((sum, choice) => sum + Number(choice.dataset.points), 0);
  if (Number(match[5]) !== points) return { error: 'The point total in the vector does not match its selections.' };
  if (points < menu.targetPoints) return { error: `A deployment vector requires at least ${menu.targetPoints} points.` };

  return { selected };
}

vectorOutput.addEventListener('input', () => {
  const editedVector = vectorOutput.value.trim();
  const isGeneratedVector = editedVector === generatedVector;
  copyButton.disabled = !isGeneratedVector || !generatedVector;
  loadVectorButton.disabled = !editedVector;
  copyStatus.textContent = '';
  vectorInputStatus.textContent = '';
  vectorInputStatus.classList.remove('is-error');
});

loadVectorButton.addEventListener('click', () => {
  const result = getVectorChoices(vectorOutput.value.trim());
  if (result.error) {
    vectorInputStatus.textContent = result.error;
    vectorInputStatus.classList.add('is-error');
    return;
  }

  for (const choice of choiceInputs) {
    choice.checked = choice.classList.contains('required-choice') || result.selected.includes(choice);
  }
  updateCalculator();
  vectorInputStatus.textContent = 'Menu loaded from vector.';
  vectorInputStatus.classList.remove('is-error');
});

copyButton.addEventListener('click', async () => {
  copyStatus.textContent = 'Copying vector…';
  let timeoutId;
  try {
    await Promise.race([
      navigator.clipboard.writeText(generatedVector),
      new Promise((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error('Clipboard copy timed out.')), 1500);
      }),
    ]);
    copyStatus.textContent = 'Vector copied to clipboard.';
  } catch {
    vectorOutput.focus();
    vectorOutput.select();
    copyStatus.textContent = 'Clipboard access was blocked. The vector is selected; copy it manually.';
  } finally {
    window.clearTimeout(timeoutId);
  }
});

resetButton.addEventListener('click', () => {
  for (const choice of choiceInputs) {
    if (!choice.classList.contains('required-choice')) choice.checked = false;
  }
  updateCalculator();
  document.querySelector('#menu-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

renderMenu();
updateCalculator();
