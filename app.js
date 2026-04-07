const multiValueFilterKeys = new Set(["year", "updatedYear"]);

const state = {
  allRecords: [],
  filteredRecords: [],
  datasetName: "",
  filters: createDefaultFilters(),
  sortField: "updatedDate",
  sortDirection: "desc",
};

const palette = ["#0c6b58", "#d26643", "#315c85", "#8e9d5d", "#b78b32", "#7e5e93"];
const tableRowLimit = 50;

const elements = {
  datasetName: document.querySelector("#dataset-name"),
  metricGrid: document.querySelector("#metric-grid"),
  insights: document.querySelector("#insights"),
  statusChart: document.querySelector("#status-chart"),
  statusLegend: document.querySelector("#status-legend"),
  typeChart: document.querySelector("#type-chart"),
  yearChart: document.querySelector("#year-chart"),
  authorChart: document.querySelector("#author-chart"),
  recordsBody: document.querySelector("#records-body"),
  tableSummary: document.querySelector("#table-summary"),
  activeFilters: document.querySelector("#active-filters"),
  searchInput: document.querySelector("#search-input"),
  statusFilter: document.querySelector("#status-filter"),
  typeFilter: document.querySelector("#type-filter"),
  authorFilter: document.querySelector("#author-filter"),
  yearFilter: document.querySelector("#year-filter"),
  yearFilterSummary: document.querySelector("#year-filter-summary"),
  yearFilterMenu: document.querySelector("#year-filter-menu"),
  updatedYearFilter: document.querySelector("#updated-year-filter"),
  updatedYearFilterSummary: document.querySelector("#updated-year-filter-summary"),
  updatedYearFilterMenu: document.querySelector("#updated-year-filter-menu"),
  urlFilter: document.querySelector("#url-filter"),
  clearFilters: document.querySelector("#clear-filters"),
  csvUpload: document.querySelector("#csv-upload"),
  reloadDefault: document.querySelector("#reload-default"),
  exportCsv: document.querySelector("#export-csv"),
  sortField: document.querySelector("#sort-field"),
  sortDirection: document.querySelector("#sort-direction"),
  metricCardTemplate: document.querySelector("#metric-card-template"),
};

const multiSelectControls = {
  year: {
    root: elements.yearFilter,
    summary: elements.yearFilterSummary,
    menu: elements.yearFilterMenu,
    allLabel: "All years",
    singularLabel: "year",
  },
  updatedYear: {
    root: elements.updatedYearFilter,
    summary: elements.updatedYearFilterSummary,
    menu: elements.updatedYearFilterMenu,
    allLabel: "All update years",
    singularLabel: "update year",
  },
};

boot().catch((error) => {
  console.error(error);
  renderFailure(error);
});

async function boot() {
  bindEvents();
  const defaultCsv = document.body.dataset.defaultCsv;
  await loadDatasetFromUrl(defaultCsv, defaultCsv);
}

function bindEvents() {
  elements.searchInput.addEventListener("input", (event) => {
    state.filters.search = event.target.value.trim().toLowerCase();
    render();
  });

  for (const [key, element] of [
    ["status", elements.statusFilter],
    ["type", elements.typeFilter],
    ["author", elements.authorFilter],
    ["urlMode", elements.urlFilter],
  ]) {
    element.addEventListener("change", (event) => {
      state.filters[key] = event.target.value;
      render();
    });
  }

  elements.sortField.addEventListener("change", (event) => {
    state.sortField = event.target.value;
    render();
  });

  elements.sortDirection.addEventListener("click", () => {
    state.sortDirection = state.sortDirection === "desc" ? "asc" : "desc";
    elements.sortDirection.textContent = state.sortDirection === "desc" ? "Descending" : "Ascending";
    render();
  });

  elements.clearFilters.addEventListener("click", () => {
    state.filters = createDefaultFilters();
    syncAllFilterControls();
    render();
  });

  elements.csvUpload.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const text = await file.text();
    loadDatasetFromText(text, file.name);
  });

  elements.reloadDefault.addEventListener("click", async () => {
    const defaultCsv = document.body.dataset.defaultCsv;
    await loadDatasetFromUrl(defaultCsv, defaultCsv);
  });

  elements.exportCsv.addEventListener("click", () => {
    exportFilteredCsv();
  });

  document.addEventListener("click", (event) => {
    for (const { root } of Object.values(multiSelectControls)) {
      if (root.open && !root.contains(event.target)) {
        root.open = false;
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }
    for (const { root } of Object.values(multiSelectControls)) {
      root.open = false;
    }
  });
}

async function loadDatasetFromUrl(url, label) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${label}`);
  }
  const text = await response.text();
  loadDatasetFromText(text, label);
}

function loadDatasetFromText(text, datasetName) {
  const rows = parseCsv(text);
  const [header, ...records] = rows;
  if (!header || !records.length) {
    throw new Error("CSV did not contain any records.");
  }

  const columns = Object.fromEntries(header.map((name, index) => [name, index]));
  state.allRecords = records
    .map((row) => normalizeRecord(row, columns))
    .filter((record) => record.title || record.url || record.author);
  state.datasetName = datasetName;
  resetFiltersForDataset();
  render();
}

function resetFiltersForDataset() {
  state.filters = createDefaultFilters();
  state.sortField = "updatedDate";
  state.sortDirection = "desc";
  elements.sortField.value = "updatedDate";
  elements.sortDirection.textContent = "Descending";
  populateSelect(elements.statusFilter, "All statuses", uniqueValues(state.allRecords, "status"));
  populateSelect(elements.typeFilter, "All types", uniqueValues(state.allRecords, "contentType"));
  populateSelect(elements.authorFilter, "All authors", uniqueValues(state.allRecords, "author"));
  populateMultiSelect("year", sortYearValues(uniqueValues(state.allRecords, "authoredYear")));
  populateMultiSelect("updatedYear", sortYearValues(uniqueValues(state.allRecords, "updatedYear")));
  syncAllFilterControls();
}

function render() {
  const filtered = applyFilters(state.allRecords);
  state.filteredRecords = sortRecords(filtered);
  elements.datasetName.textContent = state.datasetName;
  elements.exportCsv.disabled = state.filteredRecords.length === 0;
  renderFilterHighlights();
  renderMetrics(state.filteredRecords);
  renderInsights(state.filteredRecords);
  renderActiveFilters();
  renderStatusChart(state.filteredRecords);
  renderBarChart({
    target: elements.typeChart,
    data: countBy(state.filteredRecords, "contentType"),
    activeValue: state.filters.type,
    onClick: (value) => toggleFilter("type", value),
  });
  renderYearChart();
  renderBarChart({
    target: elements.authorChart,
    data: countBy(state.filteredRecords, "author").slice(0, 8),
    activeValue: state.filters.author,
    onClick: (value) => toggleFilter("author", value),
  });
  renderTable();
}

function applyFilters(records) {
  return records.filter((record) => {
    if (state.filters.search) {
      const haystack = `${record.title} ${record.url}`.toLowerCase();
      if (!haystack.includes(state.filters.search)) {
        return false;
      }
    }

    if (state.filters.status !== "all" && record.status !== state.filters.status) {
      return false;
    }

    if (state.filters.type !== "all" && record.contentType !== state.filters.type) {
      return false;
    }

    if (state.filters.author !== "all" && record.author !== state.filters.author) {
      return false;
    }

    if (state.filters.year.length && !state.filters.year.includes(String(record.authoredYear))) {
      return false;
    }

    if (state.filters.updatedYear.length && !state.filters.updatedYear.includes(String(record.updatedYear))) {
      return false;
    }

    if (state.filters.urlMode !== "all" && record.urlMode !== state.filters.urlMode) {
      return false;
    }

    return true;
  });
}

function sortRecords(records) {
  const direction = state.sortDirection === "desc" ? -1 : 1;
  return [...records].sort((left, right) => {
    const leftValue = left[state.sortField];
    const rightValue = right[state.sortField];
    if (leftValue === rightValue) {
      return left.title.localeCompare(right.title);
    }
    if (leftValue == null) {
      return 1;
    }
    if (rightValue == null) {
      return -1;
    }
    if (leftValue instanceof Date && rightValue instanceof Date) {
      return (leftValue - rightValue) * direction;
    }
    return String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true }) * direction;
  });
}

function renderMetrics(records) {
  const total = records.length;
  const published = records.filter((record) => record.status === "Published").length;
  const profiles = records.filter((record) => record.contentType === "Profiles").length;
  const nodeAliases = records.filter((record) => record.urlMode === "node").length;
  const deepestPage = records.reduce((deepest, record) => {
    if (!deepest || record.pathDepth > deepest.pathDepth) {
      return record;
    }
    return deepest;
  }, null);
  const authoredYears = countBy(records, "authoredYear");
  const busiestYear = authoredYears[0];

  const metricData = [
    {
      label: "Visible records",
      value: formatNumber(total),
      detail: `${formatPercent(total / Math.max(state.allRecords.length, 1))} of the full CSV`,
    },
    {
      label: "Published share",
      value: formatPercent(published / Math.max(total, 1)),
      detail: `${formatNumber(published)} published vs ${formatNumber(total - published)} unpublished`,
    },
    {
      label: "Profiles",
      value: formatPercent(profiles / Math.max(total, 1)),
      detail: `${formatNumber(profiles)} profile records in the current slice`,
    },
    {
      label: "Legacy /node URLs",
      value: formatNumber(nodeAliases),
      detail: `${formatPercent(nodeAliases / Math.max(total, 1))} of filtered records`,
    },
    {
      label: "Busiest authored year",
      value: busiestYear?.label ?? "N/A",
      detail: busiestYear ? `${formatNumber(busiestYear.value)} records` : deepestPage ? deepestPage.title : "No data",
    },
  ];

  elements.metricGrid.replaceChildren(
    ...metricData.map((metric) => {
      const card = elements.metricCardTemplate.content.firstElementChild.cloneNode(true);
      card.querySelector(".metric-label").textContent = metric.label;
      card.querySelector(".metric-value").textContent = metric.value;
      card.querySelector(".metric-detail").textContent = metric.detail;
      return card;
    })
  );
}

function renderInsights(records) {
  const insights = [];
  const total = records.length;
  const types = countBy(records, "contentType");
  const authors = countBy(records, "author");
  const years = countBy(records, "authoredYear");
  const published = records.filter((record) => record.status === "Published").length;
  const nodeAliases = records.filter((record) => record.urlMode === "node").length;
  const avgDepth = average(records.map((record) => record.pathDepth));

  if (!total) {
    elements.insights.innerHTML = '<div class="empty-state">No records match the current filters.</div>';
    return;
  }

  if (types[0]) {
    insights.push({
      title: "Content mix is concentrated",
      body: `${types[0].label} makes up ${formatPercent(types[0].value / total)} of the current slice.`,
    });
  }

  if (authors[0]) {
    insights.push({
      title: "Editing is centralized",
      body: `${authors[0].label} accounts for ${formatNumber(authors[0].value)} records, the largest author share in view.`,
    });
  }

  if (years[0]) {
    insights.push({
      title: "There was a strong publishing wave",
      body: `${years[0].label} is the busiest authored year with ${formatNumber(years[0].value)} records.`,
    });
  }

  insights.push({
    title: "Publishing coverage",
    body: `${formatPercent(published / total)} of the filtered records are published.`,
  });

  insights.push({
    title: "URL cleanup signal",
    body:
      nodeAliases > 0
        ? `${formatNumber(nodeAliases)} records still use legacy /node aliases. This is usually a good cleanup list for SEO and editor UX.`
        : "No legacy /node aliases appear in the current slice.",
  });

  insights.push({
    title: "Information architecture depth",
    body: `The average URL depth in this slice is ${avgDepth.toFixed(1)} levels.`,
  });

  elements.insights.replaceChildren(
    ...insights.slice(0, 5).map((insight) => {
      const card = document.createElement("div");
      card.className = "insight";
      card.innerHTML = `<strong>${escapeHtml(insight.title)}</strong><span>${escapeHtml(insight.body)}</span>`;
      return card;
    })
  );
}

function renderActiveFilters() {
  const pills = [];
  for (const [key, value] of Object.entries(state.filters)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        pills.push(buildFilterPill(key, item, true));
      }
      continue;
    }
    if (!value || value === "all") {
      continue;
    }
    pills.push(buildFilterPill(key, value, false));
  }

  if (!pills.length) {
    const empty = document.createElement("span");
    empty.className = "chip-label";
    empty.textContent = "No active filters. Click a chart row to narrow the view.";
    elements.activeFilters.replaceChildren(empty);
    return;
  }

  elements.activeFilters.replaceChildren(...pills);
}

function renderFilterHighlights() {
  const controlStates = [
    [elements.searchInput.closest(".control"), Boolean(state.filters.search)],
    [elements.statusFilter.closest(".control"), state.filters.status !== "all"],
    [elements.typeFilter.closest(".control"), state.filters.type !== "all"],
    [elements.authorFilter.closest(".control"), state.filters.author !== "all"],
    [elements.yearFilter.closest(".control"), state.filters.year.length > 0],
    [elements.updatedYearFilter.closest(".control"), state.filters.updatedYear.length > 0],
    [elements.urlFilter.closest(".control"), state.filters.urlMode !== "all"],
  ];

  for (const [control, isActive] of controlStates) {
    control?.classList.toggle("active", isActive);
  }
}

function renderStatusChart(records) {
  const statusData = countBy(records, "status");
  const total = Math.max(records.length, 1);
  elements.statusChart.replaceChildren(
    ...statusData.map((entry, index) => {
      const segment = document.createElement("button");
      segment.type = "button";
      segment.className = "stacked-segment";
      segment.style.width = `${(entry.value / total) * 100}%`;
      segment.style.background = index === 0 ? palette[0] : palette[1];
      segment.title = `${entry.label}: ${entry.value}`;
      segment.addEventListener("click", () => toggleFilter("status", entry.label));
      return segment;
    })
  );

  elements.statusLegend.replaceChildren(
    ...statusData.map((entry, index) => {
      const legend = document.createElement("button");
      legend.type = "button";
      legend.className = `legend-chip${state.filters.status === entry.label ? " active" : ""}`;
      legend.innerHTML = `
        <span class="legend-key">
          <span class="legend-dot" style="background:${palette[index]}"></span>
          <span>${escapeHtml(entry.label)}</span>
        </span>
        <strong>${formatNumber(entry.value)}</strong>
      `;
      legend.addEventListener("click", () => toggleFilter("status", entry.label));
      return legend;
    })
  );
}

function renderBarChart({ target, data, activeValue, onClick }) {
  if (!data.length) {
    target.innerHTML = '<div class="empty-state">No chart data for the current filters.</div>';
    return;
  }
  const maxValue = data[0].value;
  target.replaceChildren(
    ...data.map((entry, index) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = `bar-row${activeValue === entry.label ? " active" : ""}`;
      row.innerHTML = `
        <div class="bar-meta">
          <span>${escapeHtml(entry.label)}</span>
          <strong>${formatNumber(entry.value)}</strong>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${(entry.value / maxValue) * 100}%;background:${palette[index % palette.length]}"></div>
        </div>
      `;
      row.addEventListener("click", () => onClick(entry.label));
      return row;
    })
  );
}

function renderYearChart() {
  const yearData = countBy(state.filteredRecords, "authoredYear").sort((left, right) => Number(left.label) - Number(right.label));
  if (!yearData.length) {
    elements.yearChart.innerHTML = '<div class="empty-state">No authored dates in the current slice.</div>';
    return;
  }
  const maxValue = Math.max(...yearData.map((entry) => entry.value));
  elements.yearChart.replaceChildren(
    ...yearData.map((entry) => {
      const wrapper = document.createElement("div");
      wrapper.className = "year-bar";
      const button = document.createElement("button");
      button.type = "button";
      button.className = state.filters.year.includes(entry.label) ? "active" : "";
      button.innerHTML = `
        <span class="year-value">${formatNumber(entry.value)}</span>
        <span class="year-column" style="height:${Math.max((entry.value / maxValue) * 170, 10)}px"></span>
        <span class="year-label">${escapeHtml(entry.label)}</span>
      `;
      button.addEventListener("click", () => toggleFilter("year", entry.label));
      wrapper.append(button);
      return wrapper;
    })
  );
}

function renderTable() {
  if (!state.filteredRecords.length) {
    elements.recordsBody.innerHTML =
      '<tr><td colspan="7"><div class="empty-state">No rows match the current filters.</div></td></tr>';
    elements.tableSummary.textContent = "0 matching rows.";
    return;
  }

  elements.recordsBody.replaceChildren(
    ...state.filteredRecords.slice(0, tableRowLimit).map((record) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(record.title || "Untitled")}</td>
        <td><span class="status-badge ${record.status.toLowerCase()}">${escapeHtml(record.status)}</span></td>
        <td>${escapeHtml(record.contentType)}</td>
        <td>${escapeHtml(record.author)}</td>
        <td>${escapeHtml(formatDate(record.authoredDate))}</td>
        <td>${escapeHtml(formatDate(record.updatedDate))}</td>
        <td><a class="alias-link" href="${escapeAttribute(record.url)}" target="_blank" rel="noreferrer">${escapeHtml(record.url)}</a></td>
      `;
      return row;
    })
  );

  const shown = Math.min(state.filteredRecords.length, tableRowLimit);
  elements.tableSummary.textContent = `Showing ${formatNumber(shown)} of ${formatNumber(state.filteredRecords.length)} matching rows.`;
}

function exportFilteredCsv() {
  if (!state.filteredRecords.length) {
    return;
  }

  const headers = ["Title", "Node ID", "Content type", "Author", "Authored on", "Status", "Updated", "Page Alias"];
  const rows = state.filteredRecords.map((record) => [
    record.title,
    record.nodeId,
    record.contentType,
    record.author,
    formatExportDate(record.authoredDate),
    record.status,
    formatExportDate(record.updatedDate),
    record.url,
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsvValue).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = buildExportFilename();
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function normalizeRecord(row, columns) {
  const title = valueFrom(row, columns, "Title");
  const contentType = valueFrom(row, columns, "Content type") || "Unclassified";
  const author = valueFrom(row, columns, "Author") || "Unknown";
  const status = valueFrom(row, columns, "Status") || "Unknown";
  const url = valueFrom(row, columns, "Page Alias");
  const authoredDate = parseDate(valueFrom(row, columns, "Authored on"));
  const updatedDate = parseDate(valueFrom(row, columns, "Updated"));
  const path = safeUrlPath(url);
  return {
    title,
    nodeId: valueFrom(row, columns, "Node ID"),
    contentType,
    author,
    status,
    url,
    authoredDate,
    updatedDate,
    authoredYear: authoredDate ? String(authoredDate.getFullYear()) : "Unknown",
    updatedYear: updatedDate ? String(updatedDate.getFullYear()) : "Unknown",
    urlMode: /\/node\//.test(url) ? "node" : "custom",
    pathDepth: path ? path.split("/").filter(Boolean).length : 0,
  };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function parseDate(input) {
  if (!input) {
    return null;
  }
  const normalized = input.replace(/^[A-Za-z]{3},\s*/, "");
  const match = normalized.match(/^(\d{2})\/(\d{2})\/(\d{4})\s-\s(\d{2}):(\d{2})$/);
  if (!match) {
    return null;
  }
  const [, month, day, year, hour, minute] = match;
  return new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
}

function countBy(records, key) {
  return Object.entries(
    records.reduce((accumulator, record) => {
      const value = record[key] || "Unknown";
      accumulator[value] = (accumulator[value] || 0) + 1;
      return accumulator;
    }, {})
  )
    .map(([label, value]) => ({ label, value }))
    .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label));
}

function uniqueValues(records, key) {
  return [...new Set(records.map((record) => record[key]).filter(Boolean))].sort((left, right) =>
    String(left).localeCompare(String(right), undefined, { numeric: true })
  );
}

function populateSelect(select, allLabel, values) {
  select.replaceChildren(
    ...[
      new Option(allLabel, "all"),
      ...values.map((value) => new Option(value, value)),
    ]
  );
  select.value = "all";
}

function populateMultiSelect(key, values) {
  const control = multiSelectControls[key];
  control.menu.replaceChildren(
    ...values.map((value) => {
      const label = document.createElement("label");
      label.className = "multi-option";
      label.innerHTML = `
        <input type="checkbox" value="${escapeAttribute(value)}" />
        <span class="multi-option-label">${escapeHtml(value)}</span>
      `;
      label.querySelector("input").addEventListener("change", (event) => {
        setMultiFilterValue(key, value, event.target.checked);
      });
      return label;
    })
  );
  syncFilterControl(key);
}

function toggleFilter(key, value) {
  if (multiValueFilterKeys.has(key)) {
    state.filters[key] = toggleArrayValue(state.filters[key], value);
  } else {
    state.filters[key] = state.filters[key] === value ? "all" : value;
  }
  syncFilterControl(key);
  render();
}

function clearFilter(key) {
  state.filters[key] = defaultFilterValue(key);
  syncFilterControl(key);
  render();
}

function labelForFilter(key) {
  return {
    search: "Search",
    status: "Status",
    type: "Type",
    author: "Author",
    year: "Authored",
    updatedYear: "Updated",
    urlMode: "URL",
  }[key];
}

function sortYearValues(values) {
  return [...values].sort((left, right) => {
    const leftNumber = Number(left);
    const rightNumber = Number(right);
    const leftValid = Number.isFinite(leftNumber);
    const rightValid = Number.isFinite(rightNumber);
    if (leftValid && rightValid) {
      return leftNumber - rightNumber;
    }
    if (leftValid) {
      return -1;
    }
    if (rightValid) {
      return 1;
    }
    return String(left).localeCompare(String(right));
  });
}

function syncFilterControl(key) {
  if (key === "search") {
    elements.searchInput.value = state.filters.search;
  }
  if (key === "status") {
    elements.statusFilter.value = state.filters.status;
  }
  if (key === "type") {
    elements.typeFilter.value = state.filters.type;
  }
  if (key === "author") {
    elements.authorFilter.value = state.filters.author;
  }
  if (key === "year") {
    syncMultiSelect("year");
  }
  if (key === "updatedYear") {
    syncMultiSelect("updatedYear");
  }
  if (key === "urlMode") {
    elements.urlFilter.value = state.filters.urlMode;
  }
}

function syncAllFilterControls() {
  elements.searchInput.value = state.filters.search;
  elements.statusFilter.value = state.filters.status;
  elements.typeFilter.value = state.filters.type;
  elements.authorFilter.value = state.filters.author;
  elements.urlFilter.value = state.filters.urlMode;
  syncMultiSelect("year");
  syncMultiSelect("updatedYear");
}

function syncMultiSelect(key) {
  const control = multiSelectControls[key];
  const selected = state.filters[key];
  control.summary.textContent = formatMultiSelectSummary(key, selected);
  for (const input of control.menu.querySelectorAll('input[type="checkbox"]')) {
    input.checked = selected.includes(input.value);
  }
}

function formatMultiSelectSummary(key, selected) {
  const control = multiSelectControls[key];
  if (!selected.length) {
    return control.allLabel;
  }
  if (selected.length <= 2) {
    return selected.join(", ");
  }
  return `${selected.length} ${control.singularLabel}s selected`;
}

function setMultiFilterValue(key, value, checked) {
  const nextValues = new Set(state.filters[key]);
  if (checked) {
    nextValues.add(value);
  } else {
    nextValues.delete(value);
  }
  state.filters[key] = sortYearValues([...nextValues]);
  syncFilterControl(key);
  render();
}

function toggleArrayValue(values, value) {
  const nextValues = new Set(values);
  if (nextValues.has(value)) {
    nextValues.delete(value);
  } else {
    nextValues.add(value);
  }
  return sortYearValues([...nextValues]);
}

function buildFilterPill(key, value, isMultiValue) {
  const pill = document.createElement("button");
  pill.className = "filter-pill";
  pill.type = "button";
  pill.textContent = `${labelForFilter(key)}: ${value}`;
  pill.addEventListener("click", () => {
    if (isMultiValue) {
      toggleFilter(key, value);
      return;
    }
    clearFilter(key);
  });
  return pill;
}

function createDefaultFilters() {
  return {
    search: "",
    status: "all",
    type: "all",
    author: "all",
    year: [],
    updatedYear: [],
    urlMode: "all",
  };
}

function defaultFilterValue(key) {
  return multiValueFilterKeys.has(key) ? [] : key === "search" ? "" : "all";
}

function valueFrom(row, columns, name) {
  return (row[columns[name]] || "").trim();
}

function safeUrlPath(url) {
  try {
    return url ? new URL(url).pathname : "";
  } catch {
    return "";
  }
}

function average(values) {
  if (!values.length) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value);
}

function formatPercent(value) {
  return new Intl.NumberFormat(undefined, {
    style: "percent",
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatExportDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day} ${hours}:${minutes}`;
}

function escapeCsvValue(value) {
  const stringValue = String(value ?? "");
  if (/["\r\n,]/.test(stringValue)) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }
  return stringValue;
}

function buildExportFilename() {
  const safeDataset = (state.datasetName || "filtered-data")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9-_]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `${safeDataset || "filtered-data"}-filtered.csv`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

function renderFailure(error) {
  document.body.innerHTML = `
    <main class="page-shell">
      <section class="panel">
        <p class="section-label">Dashboard Error</p>
        <h1>Could not load the CSV.</h1>
        <p class="hero-text">${escapeHtml(error.message)}</p>
      </section>
    </main>
  `;
}
