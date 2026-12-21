(function () {
    var MAX_MINUTES = (47 * 60) + 59;

    var parseTimeToMinutes = function (raw) {
        var value = (raw || "").trim();
        if (value === "") {
            return null;
        }
        if (value.charAt(0) === ".") {
            value = value.slice(1);
        }
        var colon = value.match(/^(\d{1,2})[:.](\d{2})$/);
        if (colon) {
            return hoursMinutesToMinutes(parseInt(colon[1], 10), parseInt(colon[2], 10));
        }
        var space = value.match(/^(\d{1,2})\s+(\d{2})$/);
        if (space) {
            return hoursMinutesToMinutes(parseInt(space[1], 10), parseInt(space[2], 10));
        }
        if (/^\d{3,4}$/.test(value)) {
            var hours;
            var minutes;
            if (value.length === 3) {
                hours = parseInt(value.charAt(0), 10);
                minutes = parseInt(value.slice(1), 10);
            } else {
                hours = parseInt(value.slice(0, 2), 10);
                minutes = parseInt(value.slice(2), 10);
            }
            return hoursMinutesToMinutes(hours, minutes);
        }
        if (/^\d{1,2}$/.test(value)) {
            return hoursMinutesToMinutes(parseInt(value, 10), 0);
        }
        return null;
    };

    var hoursMinutesToMinutes = function (hours, minutes) {
        if (hours > 47 || minutes > 59) {
            return null;
        }
        return (hours * 60) + minutes;
    };

    var formatMinutesToTime = function (minutes) {
        if (minutes < 0 || minutes > MAX_MINUTES) {
            return "";
        }
        var h = Math.floor(minutes / 60);
        var m = minutes % 60;
        return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
    };

    var formatDurationLabel = function (durationMinutes, overnight) {
        if (durationMinutes === null || durationMinutes <= 0) {
            return "";
        }
        var hours = Math.floor(durationMinutes / 60);
        var remainder = durationMinutes % 60;
        var text;
        if (hours === 0) {
            text = remainder + " min";
        } else {
            text = hours + " h " + String(remainder).padStart(2, "0") + " min";
        }
        if (overnight) {
            return "Overnight · " + text;
        }
        return text;
    };

    var normalizeTimeInput = function (raw, timeInMinutes) {
        var value = (raw || "").trim();
        if (value === "") {
            return { normalized: "", minutes: null, valid: true };
        }
        var minutes = parseTimeToMinutes(value);
        if (minutes === null) {
            return { normalized: value, minutes: null, valid: false };
        }
        if (timeInMinutes !== null && timeInMinutes !== undefined) {
            var inHours = Math.floor(timeInMinutes / 60);
            var outHours = Math.floor(minutes / 60);
            if (inHours >= 22 && inHours <= 23 && outHours >= 0 && outHours <= 3 && minutes <= timeInMinutes) {
                minutes = minutes + (24 * 60);
            }
        }
        return {
            normalized: formatMinutesToTime(minutes),
            minutes: minutes,
            valid: true,
        };
    };

    var slotKey = function (pid, period) {
        return "slot-" + pid + "-" + period;
    };

    var getSlotInputs = function (key) {
        return document.querySelectorAll('[data-slot="' + CSS.escape(key) + '"]');
    };

    var getSlotCell = function (pid, period) {
        return document.querySelector(
            '.visit-slot-cell[data-pid="' + CSS.escape(String(pid)) + '"][data-period="' + CSS.escape(period) + '"]'
        );
    };

    var getInOutForKey = function (key) {
        var inputs = getSlotInputs(key);
        var timeIn = null;
        var timeOut = null;
        inputs.forEach(function (input) {
            var role = input.getAttribute("data-time-role");
            if (role === "in") {
                timeIn = input;
            } else if (role === "out") {
                timeOut = input;
            }
        });
        if (!timeIn || !timeOut) {
            var list = Array.prototype.slice.call(inputs);
            timeIn = timeIn || list[0] || null;
            timeOut = timeOut || list[1] || null;
        }
        return { timeIn: timeIn, timeOut: timeOut };
    };

    var getMissedForKey = function (key) {
        return document.querySelector('.missed-toggle[data-missed-for="' + CSS.escape(key) + '"]');
    };

    var syncMissedVisual = function (key) {
        var missed = getMissedForKey(key);
        var periodCell = missed ? missed.closest(".visit-period-cell") : null;
        var pair = getInOutForKey(key);
        var missedOn = missed && missed.checked;
        if (pair.timeIn) {
            pair.timeIn.readOnly = !!missedOn;
        }
        if (pair.timeOut) {
            pair.timeOut.readOnly = !!missedOn;
        }
        if (periodCell) {
            if (missedOn) {
                periodCell.classList.add("visit-period-missed");
            } else {
                periodCell.classList.remove("visit-period-missed");
            }
        }
        updateDurationForKey(key);
    };

    var updateDurationForKey = function (key) {
        var pair = getInOutForKey(key);
        var missed = getMissedForKey(key);
        var cell = missed ? missed.closest(".visit-slot-cell") : null;
        var durationEl = cell ? cell.querySelector(".duration") : null;
        if (!durationEl) {
            return;
        }
        if (missed && missed.checked) {
            durationEl.textContent = durationEl.getAttribute("data-missed-label") || "Not required";
            durationEl.classList.add("visit-meta-missed-text");
            syncPrintOnly(cell);
            return;
        }
        durationEl.classList.remove("visit-meta-missed-text");
        var inMin = pair.timeIn && pair.timeIn.value.trim() !== ""
            ? parseTimeToMinutes(pair.timeIn.value)
            : null;
        var outMin = pair.timeOut && pair.timeOut.value.trim() !== ""
            ? parseTimeToMinutes(pair.timeOut.value)
            : null;
        if (inMin !== null && outMin !== null && outMin > inMin) {
            var overnight = outMin >= (24 * 60);
            durationEl.textContent = formatDurationLabel(outMin - inMin, overnight);
        } else {
            durationEl.textContent = "";
        }
        syncPrintOnly(cell);
    };

    var syncPrintOnly = function (cell) {
        if (!cell) {
            return;
        }
        var printBlock = cell.querySelector(".visit-print-slot");
        if (!printBlock) {
            return;
        }
        var key = null;
        var missed = cell.querySelector(".missed-toggle");
        if (missed) {
            key = missed.getAttribute("data-missed-for");
        }
        var pair = key ? getInOutForKey(key) : { timeIn: null, timeOut: null };
        var durationEl = cell.querySelector(".duration");
        var durationText = durationEl ? durationEl.textContent : "";
        if (missed && missed.checked) {
            printBlock.innerHTML = '<span class="missed-label">' + escapeHtml(printBlock.getAttribute("data-missed-label") || "Not required") + "</span>";
            return;
        }
        var inVal = pair.timeIn ? pair.timeIn.value.trim() : "";
        var outVal = pair.timeOut ? pair.timeOut.value.trim() : "";
        if (inVal === "" && outVal === "") {
            printBlock.innerHTML = "";
            return;
        }
        var html = escapeHtml(inVal) + " - " + escapeHtml(outVal);
        if (durationText && durationText.indexOf("Not required") === -1) {
            html += ' <span class="duration">' + escapeHtml(durationText) + "</span>";
        }
        printBlock.innerHTML = html;
    };

    var escapeHtml = function (text) {
        return String(text)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    };

    var validateTimePair = function (timeInEl, timeOutEl, missedOn) {
        timeInEl.classList.remove("is-invalid");
        timeOutEl.classList.remove("is-invalid");
        if (missedOn) {
            return true;
        }
        var inRaw = timeInEl.value.trim();
        var outRaw = timeOutEl.value.trim();
        if (inRaw === "" && outRaw === "") {
            return true;
        }
        var inNorm = normalizeTimeInput(inRaw, null);
        var outNorm = normalizeTimeInput(outRaw, inNorm.minutes);
        var valid = true;
        if (inRaw !== "" && !inNorm.valid) {
            timeInEl.classList.add("is-invalid");
            valid = false;
        }
        if (outRaw !== "" && !outNorm.valid) {
            timeOutEl.classList.add("is-invalid");
            valid = false;
        }
        if (!valid) {
            return false;
        }
        if (inRaw !== "") {
            timeInEl.value = inNorm.normalized;
        }
        if (outRaw !== "") {
            timeOutEl.value = outNorm.normalized;
        }
        var inMin = inRaw === "" ? null : inNorm.minutes;
        var outMin = outRaw === "" ? null : outNorm.minutes;
        if ((inRaw !== "" && outRaw === "") || (inRaw === "" && outRaw !== "")) {
            if (inRaw !== "") {
                timeInEl.classList.add("is-invalid");
            }
            if (outRaw !== "") {
                timeOutEl.classList.add("is-invalid");
            }
            return false;
        }
        if (inMin !== null && outMin !== null && outMin <= inMin) {
            timeOutEl.classList.add("is-invalid");
            return false;
        }
        return true;
    };

    var bindTimeInput = function (input, onDirty) {
        var row = input.closest(".visit-patient-row");
        var key = input.getAttribute("data-slot");
        var onBlurValidate = function () {
            var pair = getInOutForKey(key);
            if (!pair.timeIn || !pair.timeOut) {
                return;
            }
            var missed = getMissedForKey(key);
            var missedOn = missed && missed.checked;
            var inMin = null;
            if (pair.timeIn.value.trim() !== "") {
                var inParsed = normalizeTimeInput(pair.timeIn.value, null);
                if (inParsed.valid && inParsed.minutes !== null) {
                    pair.timeIn.value = inParsed.normalized;
                    inMin = inParsed.minutes;
                }
            }
            if (pair.timeOut.value.trim() !== "") {
                var outNorm = normalizeTimeInput(pair.timeOut.value, inMin);
                if (outNorm.valid && outNorm.minutes !== null) {
                    pair.timeOut.value = outNorm.normalized;
                }
            }
            validateTimePair(pair.timeIn, pair.timeOut, missedOn);
            updateDurationForKey(key);
        };
        input.addEventListener("blur", onBlurValidate);
        input.addEventListener("input", function () {
            updateDurationForKey(key);
            if (row && onDirty) {
                onDirty(row);
            }
        });
    };

    var printButton = document.getElementById("print-matrix");
    if (printButton) {
        printButton.addEventListener("click", function () {
            window.print();
        });
    }

    document.querySelectorAll(".missed-toggle").forEach(function (box) {
        var sync = function () {
            var slot = box.getAttribute("data-missed-for") || "";
            syncMissedVisual(slot);
        };
        box.addEventListener("change", sync);
        sync();
    });

    document.querySelectorAll(".provider-teams-pull-care-team").forEach(function (form) {
        form.addEventListener("submit", function (event) {
            var teamName = form.getAttribute("data-team-name") || "";
            var count = form.getAttribute("data-patient-count") || "0";
            var message = "This updates " + teamName + " for " + count + " patients. Continue?";
            if (!window.confirm(message)) {
                event.preventDefault();
            }
        });
    });

    var filterForm = document.getElementById("visit-filter-form");
    var visitDateInput = document.getElementById("date");
    var hasUnsavedVisitRows = function () {
        return document.querySelector(".visit-row-unsaved") !== null;
    };
    var confirmLeaveIfDirty = function () {
        if (!hasUnsavedVisitRows()) {
            return true;
        }
        return window.confirm("You have unsaved visit rows. Leave this day without saving?");
    };
    var shiftDateInput = function (days) {
        if (!visitDateInput || !filterForm) {
            return;
        }
        if (!confirmLeaveIfDirty()) {
            return;
        }
        var parts = visitDateInput.value.split("-");
        if (parts.length !== 3) {
            return;
        }
        var current = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        current.setDate(current.getDate() + days);
        var y = current.getFullYear();
        var m = String(current.getMonth() + 1).padStart(2, "0");
        var d = String(current.getDate()).padStart(2, "0");
        visitDateInput.value = y + "-" + m + "-" + d;
        filterForm.submit();
    };
    if (filterForm && visitDateInput) {
        filterForm.querySelectorAll(".visit-date-step").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var step = parseInt(btn.getAttribute("data-step") || "0", 10);
                shiftDateInput(step);
            });
        });
        var todayBtn = filterForm.querySelector(".visit-date-today");
        if (todayBtn) {
            todayBtn.addEventListener("click", function () {
                if (!confirmLeaveIfDirty()) {
                    return;
                }
                var today = todayBtn.getAttribute("data-today");
                if (today) {
                    visitDateInput.value = today;
                    filterForm.submit();
                }
            });
        }
        var lastDateValue = visitDateInput.value;
        visitDateInput.addEventListener("focus", function () {
            lastDateValue = visitDateInput.value;
        });
        visitDateInput.addEventListener("change", function () {
            if (confirmLeaveIfDirty()) {
                filterForm.submit();
            } else {
                visitDateInput.value = lastDateValue;
            }
        });
    }

    var visitForm = document.getElementById("visit-day-form");
    if (visitForm) {
        var saveRowLabel = visitForm.getAttribute("data-save-row-label") || "Save row";
        var retryRowLabel = visitForm.getAttribute("data-retry-row-label") || "Retry";
        var savingRowLabel = visitForm.getAttribute("data-saving-row-label") || "Saving…";
        var savedRowLabel = visitForm.getAttribute("data-saved-row-label") || "Saved";
        var saveFailedMessage = visitForm.getAttribute("data-row-save-failed")
            || "Could not save this row. Fix any errors and try again.";
        var periodKeys = (visitForm.getAttribute("data-period-keys") || "morning,midday,afternoon,evening").split(",");
        var suppressBeforeUnload = false;
        var staffDirty = document.getElementById("staff-dirty");

        visitForm.addEventListener("submit", function () {
            suppressBeforeUnload = true;
        });

        var markStaffDirty = function () {
            if (staffDirty) {
                staffDirty.value = "1";
            }
        };
        visitForm.querySelectorAll(".staff-on-duty-input").forEach(function (input) {
            input.addEventListener("change", markStaffDirty);
        });

        var setRowDirty = function (row, dirty) {
            var flag = row.querySelector(".patient-dirty-flag");
            if (flag) {
                flag.value = dirty ? "1" : "0";
            }
            if (dirty) {
                row.classList.add("visit-row-unsaved");
            } else {
                row.classList.remove("visit-row-unsaved");
            }
        };

        var anyRowDirty = function () {
            return visitForm.querySelector(".patient-dirty-flag[value=\"1\"]") !== null;
        };

        var rowErrorBox = function (row) {
            return row.querySelector(".visit-row-error");
        };

        var rowSavedIndicator = function (row) {
            return row.querySelector(".visit-row-saved-indicator");
        };

        var clearRowError = function (row, button) {
            var box = rowErrorBox(row);
            if (box) {
                box.textContent = "";
            }
            if (button) {
                button.textContent = saveRowLabel;
                button.classList.add("btn-outline-primary");
                button.classList.remove("btn-primary");
            }
            row.querySelectorAll(".time-input.is-invalid").forEach(function (el) {
                el.classList.remove("is-invalid");
            });
        };

        var showRowError = function (row, messages, button) {
            var box = rowErrorBox(row);
            if (box) {
                box.textContent = messages.join(" ");
            }
            setRowDirty(row, true);
            row.classList.add("visit-row-error-state");
            if (button) {
                button.textContent = retryRowLabel;
            }
        };

        var flashRowSaved = function (row, button) {
            row.classList.add("visit-row-saved");
            var indicator = rowSavedIndicator(row);
            if (indicator) {
                indicator.textContent = savedRowLabel;
            }
            if (button) {
                button.textContent = saveRowLabel;
                button.classList.add("btn-outline-primary");
                button.classList.remove("btn-primary");
            }
            window.setTimeout(function () {
                row.classList.remove("visit-row-saved");
                if (indicator) {
                    indicator.textContent = "";
                }
            }, 1500);
        };

        visitForm.querySelectorAll(".visit-patient-row").forEach(function (row) {
            row.querySelectorAll(".time-input, .missed-toggle").forEach(function (input) {
                if (input.classList.contains("time-input")) {
                    bindTimeInput(input, function (dirtyRow) {
                        setRowDirty(dirtyRow, true);
                    });
                }
                var markDirty = function () {
                    setRowDirty(row, true);
                };
                input.addEventListener("change", markDirty);
                if (!input.classList.contains("time-input")) {
                    input.addEventListener("input", markDirty);
                }
            });
        });

        visitForm.querySelectorAll(".quick-add-30").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var key = btn.getAttribute("data-slot") || "";
                var pair = getInOutForKey(key);
                if (!pair.timeIn || !pair.timeOut) {
                    return;
                }
                var missed = getMissedForKey(key);
                if (missed && missed.checked) {
                    return;
                }
                var inNorm = normalizeTimeInput(pair.timeIn.value, null);
                if (!inNorm.valid || inNorm.minutes === null) {
                    pair.timeIn.classList.add("is-invalid");
                    return;
                }
                pair.timeIn.value = inNorm.normalized;
                var outMin = inNorm.minutes + 30;
                if (outMin > MAX_MINUTES) {
                    outMin = MAX_MINUTES;
                }
                pair.timeOut.value = formatMinutesToTime(outMin);
                pair.timeIn.classList.remove("is-invalid");
                pair.timeOut.classList.remove("is-invalid");
                updateDurationForKey(key);
                var row = btn.closest(".visit-patient-row");
                if (row) {
                    setRowDirty(row, true);
                }
            });
        });

        window.addEventListener("beforeunload", function (event) {
            if (suppressBeforeUnload || !anyRowDirty()) {
                return;
            }
            event.preventDefault();
            event.returnValue = "";
        });

        var syncAllPrintSlots = function (row) {
            row.querySelectorAll(".visit-slot-cell").forEach(function (cell) {
                syncPrintOnly(cell);
            });
        };

        var saveRowViaFetch = function (row, button) {
            var formData = new FormData(visitForm);
            formData.set("save_mode", "row");
            visitForm.querySelectorAll(".patient-dirty-flag").forEach(function (flag) {
                formData.set(flag.name, "0");
            });
            var rowFlag = row.querySelector(".patient-dirty-flag");
            if (rowFlag) {
                formData.set(rowFlag.name, "1");
            }
            var postUrl = visitForm.getAttribute("action") || window.location.href;
            var prevLabel = button ? button.textContent : "";
            if (button) {
                button.disabled = true;
                button.textContent = savingRowLabel;
            }
            return fetch(postUrl, {
                method: "POST",
                body: formData,
                credentials: "same-origin",
                headers: {
                    Accept: "application/json",
                },
            }).then(function (response) {
                return response.json();
            }).then(function (data) {
                if (data && data.ok === true) {
                    clearRowError(row, button);
                    setRowDirty(row, false);
                    syncAllPrintSlots(row);
                    flashRowSaved(row, button);
                    if (typeof window.providerTeamsOnRowSaved === "function") {
                        window.providerTeamsOnRowSaved(row);
                    }
                    return data;
                }
                var errors = data && Array.isArray(data.errors) ? data.errors : [saveFailedMessage];
                showRowError(row, errors, button);
                return data;
            }).finally(function () {
                if (button) {
                    button.disabled = false;
                    if (button.textContent === savingRowLabel) {
                        button.textContent = prevLabel || saveRowLabel;
                    }
                }
            });
        };

        visitForm.querySelectorAll(".save-patient-row").forEach(function (button) {
            button.addEventListener("click", function () {
                var pid = button.getAttribute("data-pid");
                var row = visitForm.querySelector('.visit-patient-row[data-pid="' + pid + '"]');
                if (!row) {
                    return;
                }
                var valid = true;
                periodKeys.forEach(function (period) {
                    var key = slotKey(pid, period);
                    var pair = getInOutForKey(key);
                    var missed = getMissedForKey(key);
                    if (pair.timeIn && pair.timeOut) {
                        if (!validateTimePair(pair.timeIn, pair.timeOut, missed && missed.checked)) {
                            valid = false;
                        }
                    }
                });
                if (!valid) {
                    showRowError(row, [saveFailedMessage], button);
                    return;
                }
                var flag = row.querySelector(".patient-dirty-flag");
                if (flag && flag.value !== "1") {
                    setRowDirty(row, true);
                }
                saveRowViaFetch(row, button).catch(function () {
                    showRowError(row, [saveFailedMessage], button);
                });
            });
        });

        window.providerTeamsSaveRow = saveRowViaFetch;
        window.providerTeamsPeriodKeys = periodKeys;
        window.providerTeamsSlotKey = slotKey;
        window.providerTeamsGetInOut = getInOutForKey;
        window.providerTeamsGetMissed = getMissedForKey;
        window.providerTeamsNormalizeTime = normalizeTimeInput;
        window.providerTeamsParseTime = parseTimeToMinutes;
        window.providerTeamsFormatTime = formatMinutesToTime;
        window.providerTeamsFormatDuration = formatDurationLabel;
        window.providerTeamsUpdateDuration = updateDurationForKey;
        window.providerTeamsValidatePair = validateTimePair;
        window.providerTeamsSetRowDirty = function (row, dirty) {
            setRowDirty(row, dirty);
        };

        var quickEntry = document.getElementById("quick-visit-entry");
        if (quickEntry) {
            initQuickEntry(quickEntry, visitForm, periodKeys, saveRowViaFetch, saveFailedMessage, retryRowLabel);
        }
    }

    function isSlotLogged(pid, period) {
        var key = slotKey(pid, period);
        var missed = getMissedForKey(key);
        if (missed && missed.checked) {
            return true;
        }
        var pair = getInOutForKey(key);
        if (!pair.timeIn || !pair.timeOut) {
            return false;
        }
        var inVal = pair.timeIn.value.trim();
        var outVal = pair.timeOut.value.trim();
        if (inVal === "" || outVal === "") {
            return false;
        }
        var inMin = parseTimeToMinutes(inVal);
        var outMin = parseTimeToMinutes(outVal);
        return inMin !== null && outMin !== null && outMin > inMin;
    }

    function initQuickEntry(quickEntry, visitForm, periodKeys, saveRowViaFetch, saveFailedMessage, retryRowLabel) {
        var qePatient = document.getElementById("qe-patient");
        var qePeriodGroup = document.getElementById("qe-period-group");
        var qeIn = document.getElementById("qe-in");
        var qeOut = document.getElementById("qe-out");
        var qeNotRequired = document.getElementById("qe-not-required");
        var qeSave = document.getElementById("qe-save-next");
        var qeProgress = document.getElementById("qe-progress");
        var qeDuration = document.getElementById("qe-duration-display");
        var qeNextPatient = document.getElementById("qe-next-patient");
        var advanceMode = "patient";
        var qeSaving = false;
        var savingLabel = visitForm.getAttribute("data-saving-row-label") || "Saving…";
        var qeSaveDefaultLabel = qeSave ? qeSave.textContent : "Save & next";

        var getRows = function () {
            return Array.prototype.slice.call(visitForm.querySelectorAll(".visit-patient-row"));
        };

        var selectedPid = function () {
            return qePatient ? qePatient.value : "";
        };

        var selectedPeriod = function () {
            var active = qePeriodGroup ? qePeriodGroup.querySelector(".qe-period.btn-primary") : null;
            return active ? active.getAttribute("data-period") : periodKeys[0];
        };

        var setSelectedPeriod = function (period) {
            if (!qePeriodGroup) {
                return;
            }
            qePeriodGroup.querySelectorAll(".qe-period").forEach(function (btn) {
                var isActive = btn.getAttribute("data-period") === period;
                btn.classList.toggle("btn-primary", isActive);
                btn.classList.toggle("btn-outline-secondary", !isActive);
            });
        };

        var countSlots = function () {
            var rows = getRows();
            var total = rows.length * periodKeys.length;
            var logged = 0;
            rows.forEach(function (row) {
                var pid = row.getAttribute("data-pid");
                periodKeys.forEach(function (period) {
                    if (isSlotLogged(pid, period)) {
                        logged += 1;
                    }
                });
            });
            return { logged: logged, total: total };
        };

        var updateProgress = function () {
            var counts = countSlots();
            if (qeProgress) {
                qeProgress.textContent = counts.logged + " / " + counts.total + " slots logged";
            }
            refreshPatientOptions();
            refreshPeriodSuffixes();
        };

        var patientLabel = function (row) {
            var pid = row.getAttribute("data-pid");
            var nameCell = row.querySelector("td");
            var name = nameCell ? nameCell.textContent.trim() : "Patient";
            var logged = 0;
            periodKeys.forEach(function (period) {
                if (isSlotLogged(pid, period)) {
                    logged += 1;
                }
            });
            return name + " (" + logged + "/" + periodKeys.length + ")";
        };

        var refreshPatientOptions = function () {
            if (!qePatient) {
                return;
            }
            var current = qePatient.value;
            qePatient.innerHTML = "";
            getRows().forEach(function (row) {
                var pid = row.getAttribute("data-pid");
                var opt = document.createElement("option");
                opt.value = pid;
                opt.textContent = patientLabel(row);
                qePatient.appendChild(opt);
            });
            if (current && qePatient.querySelector('option[value="' + CSS.escape(current) + '"]')) {
                qePatient.value = current;
            } else if (qePatient.options.length > 0) {
                qePatient.selectedIndex = 0;
            }
        };

        var refreshPeriodSuffixes = function () {
            var pid = selectedPid();
            if (!qePeriodGroup || !pid) {
                return;
            }
            qePeriodGroup.querySelectorAll(".qe-period").forEach(function (btn) {
                var period = btn.getAttribute("data-period");
                var suffix = btn.querySelector(".qe-period-suffix");
                if (!suffix) {
                    suffix = document.createElement("span");
                    suffix.className = "qe-period-suffix small ml-1";
                    btn.appendChild(suffix);
                }
                var key = slotKey(pid, period);
                var missed = getMissedForKey(key);
                if (missed && missed.checked) {
                    suffix.textContent = "—";
                } else if (isSlotLogged(pid, period)) {
                    suffix.textContent = "✓";
                } else {
                    suffix.textContent = "";
                }
            });
        };

        var loadSlotIntoQuickEntry = function () {
            var pid = selectedPid();
            var period = selectedPeriod();
            if (!pid) {
                return;
            }
            var key = slotKey(pid, period);
            var pair = getInOutForKey(key);
            var missed = getMissedForKey(key);
            if (qeIn && pair.timeIn) {
                qeIn.value = pair.timeIn.value;
            }
            if (qeOut && pair.timeOut) {
                qeOut.value = pair.timeOut.value;
            }
            if (qeNotRequired) {
                var on = missed && missed.checked;
                qeNotRequired.classList.toggle("btn-warning", on);
                qeNotRequired.classList.toggle("btn-outline-secondary", !on);
                qeNotRequired.setAttribute("aria-pressed", on ? "true" : "false");
            }
            syncQeNotRequiredInputs();
            updateQeDurationDisplay();
            refreshPeriodSuffixes();
        };

        var syncQeNotRequiredInputs = function () {
            var on = qeNotRequired && qeNotRequired.classList.contains("btn-warning");
            if (qeIn) {
                qeIn.readOnly = !!on;
            }
            if (qeOut) {
                qeOut.readOnly = !!on;
            }
            quickEntry.querySelectorAll(".qe-dur-chip").forEach(function (chip) {
                chip.disabled = !!on;
            });
        };

        var updateQeDurationDisplay = function () {
            if (!qeDuration) {
                return;
            }
            if (qeNotRequired && qeNotRequired.classList.contains("btn-warning")) {
                qeDuration.innerHTML = '<span class="text-muted small">Not required</span>';
                return;
            }
            var inNorm = normalizeTimeInput(qeIn ? qeIn.value : "", null);
            var outNorm = normalizeTimeInput(qeOut ? qeOut.value : "", inNorm.minutes);
            if (!inNorm.valid || !outNorm.valid) {
                qeDuration.innerHTML = '<span class="text-danger small">Invalid time</span>';
                return;
            }
            if (inNorm.minutes === null || outNorm.minutes === null) {
                qeDuration.innerHTML = "";
                return;
            }
            if (outNorm.minutes <= inNorm.minutes) {
                qeDuration.innerHTML = '<span class="text-danger small">Out must be after in</span>';
                return;
            }
            var overnight = outNorm.minutes >= (24 * 60);
            var label = formatDurationLabel(outNorm.minutes - inNorm.minutes, overnight);
            qeDuration.innerHTML = '<span class="badge badge-light border">' + escapeHtml(label) + "</span>";
        };

        var applyQuickEntryToMatrix = function () {
            var pid = selectedPid();
            var period = selectedPeriod();
            var key = slotKey(pid, period);
            var pair = getInOutForKey(key);
            var missed = getMissedForKey(key);
            var nrOn = qeNotRequired && qeNotRequired.classList.contains("btn-warning");
            if (missed) {
                missed.checked = !!nrOn;
                syncMissedVisual(key);
            }
            if (!nrOn && pair.timeIn && pair.timeOut) {
                var inNorm = normalizeTimeInput(qeIn.value, null);
                var outNorm = normalizeTimeInput(qeOut.value, inNorm.minutes);
                if (inNorm.valid) {
                    pair.timeIn.value = inNorm.normalized;
                }
                if (outNorm.valid) {
                    pair.timeOut.value = outNorm.normalized;
                }
            } else if (nrOn && pair.timeIn && pair.timeOut) {
                pair.timeIn.value = "";
                pair.timeOut.value = "";
            }
            updateDurationForKey(key);
            var row = visitForm.querySelector('.visit-patient-row[data-pid="' + pid + '"]');
            if (row) {
                setRowDirtyViaForm(row, true);
            }
            return row;
        };

        var setRowDirtyViaForm = function (row, dirty) {
            if (window.providerTeamsSetRowDirty) {
                window.providerTeamsSetRowDirty(row, dirty);
            }
        };

        var advanceSelection = function () {
            var pid = selectedPid();
            var period = selectedPeriod();
            var rows = getRows();
            var rowIndex = rows.findIndex(function (r) {
                return r.getAttribute("data-pid") === pid;
            });
            if (advanceMode === "period") {
                var pIndex = periodKeys.indexOf(period);
                if (pIndex < periodKeys.length - 1) {
                    setSelectedPeriod(periodKeys[pIndex + 1]);
                } else if (rowIndex < rows.length - 1 && qePatient) {
                    qePatient.selectedIndex = rowIndex + 1;
                    setSelectedPeriod(periodKeys[0]);
                }
            } else {
                if (rowIndex < rows.length - 1 && qePatient) {
                    qePatient.selectedIndex = rowIndex + 1;
                } else {
                    var patientModePeriodIndex = periodKeys.indexOf(period);
                    if (patientModePeriodIndex < periodKeys.length - 1) {
                        setSelectedPeriod(periodKeys[patientModePeriodIndex + 1]);
                    }
                }
            }
            loadSlotIntoQuickEntry();
            if (qeIn) {
                qeIn.focus();
                qeIn.select();
            }
        };

        quickEntry.querySelectorAll(".qe-advance").forEach(function (btn) {
            btn.addEventListener("click", function () {
                advanceMode = btn.getAttribute("data-advance") || "patient";
                quickEntry.querySelectorAll(".qe-advance").forEach(function (other) {
                    other.classList.toggle("active", other === btn);
                    other.classList.toggle("btn-primary", other === btn);
                    other.classList.toggle("btn-outline-secondary", other !== btn);
                });
            });
        });

        var collapseBtn = document.getElementById("qe-toggle-collapse");
        if (collapseBtn) {
            collapseBtn.addEventListener("click", function () {
                quickEntry.classList.toggle("is-collapsed");
                var hidden = quickEntry.classList.contains("is-collapsed");
                collapseBtn.textContent = hidden ? "Show" : "Hide";
                collapseBtn.setAttribute("aria-expanded", hidden ? "false" : "true");
            });
        }

        if (qePatient) {
            qePatient.addEventListener("change", loadSlotIntoQuickEntry);
        }
        if (qePeriodGroup) {
            qePeriodGroup.querySelectorAll(".qe-period").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    setSelectedPeriod(btn.getAttribute("data-period"));
                    loadSlotIntoQuickEntry();
                    if (qeIn) {
                        qeIn.focus();
                    }
                });
            });
        }
        if (qeNotRequired) {
            qeNotRequired.addEventListener("click", function () {
                var on = !qeNotRequired.classList.contains("btn-warning");
                qeNotRequired.classList.toggle("btn-warning", on);
                qeNotRequired.classList.toggle("btn-outline-secondary", !on);
                if (on && qeIn && qeOut) {
                    qeIn.value = "";
                    qeOut.value = "";
                }
                syncQeNotRequiredInputs();
                updateQeDurationDisplay();
            });
        }
        quickEntry.querySelectorAll(".qe-dur-chip").forEach(function (chip) {
            chip.addEventListener("click", function () {
                if (chip.disabled) {
                    return;
                }
                var add = parseInt(chip.getAttribute("data-minutes") || "0", 10);
                var inNorm = normalizeTimeInput(qeIn ? qeIn.value : "", null);
                if (!inNorm.valid || inNorm.minutes === null) {
                    if (qeIn) {
                        qeIn.classList.add("is-invalid");
                    }
                    return;
                }
                if (qeIn) {
                    qeIn.value = inNorm.normalized;
                    qeIn.classList.remove("is-invalid");
                }
                var outMin = inNorm.minutes + add;
                if (outMin > MAX_MINUTES) {
                    outMin = MAX_MINUTES;
                }
                if (qeOut) {
                    qeOut.value = formatMinutesToTime(outMin);
                    qeOut.classList.remove("is-invalid");
                }
                updateQeDurationDisplay();
            });
        });

        var onQeTimeInput = function () {
            if (qeIn) {
                qeIn.classList.remove("is-invalid");
            }
            if (qeOut) {
                qeOut.classList.remove("is-invalid");
            }
            updateQeDurationDisplay();
        };

        var normalizeQeFieldsOnBlur = function () {
            if (qeNotRequired && qeNotRequired.classList.contains("btn-warning")) {
                updateQeDurationDisplay();
                return;
            }
            var inMin = null;
            if (qeIn && qeIn.value.trim() !== "") {
                var inNorm = normalizeTimeInput(qeIn.value, null);
                if (inNorm.valid && inNorm.minutes !== null) {
                    qeIn.value = inNorm.normalized;
                    inMin = inNorm.minutes;
                    qeIn.classList.remove("is-invalid");
                } else {
                    qeIn.classList.add("is-invalid");
                }
            } else if (qeIn) {
                qeIn.classList.remove("is-invalid");
            }
            if (qeOut && qeOut.value.trim() !== "") {
                var outNorm = normalizeTimeInput(qeOut.value, inMin);
                if (outNorm.valid && outNorm.minutes !== null) {
                    qeOut.value = outNorm.normalized;
                    qeOut.classList.remove("is-invalid");
                } else {
                    qeOut.classList.add("is-invalid");
                }
            } else if (qeOut) {
                qeOut.classList.remove("is-invalid");
            }
            updateQeDurationDisplay();
        };

        if (qeIn) {
            qeIn.addEventListener("input", onQeTimeInput);
            qeIn.addEventListener("blur", normalizeQeFieldsOnBlur);
        }
        if (qeOut) {
            qeOut.addEventListener("input", onQeTimeInput);
            qeOut.addEventListener("blur", normalizeQeFieldsOnBlur);
        }

        var resetQeSaveUi = function () {
            qeSaving = false;
            if (qeSave) {
                qeSave.disabled = false;
                qeSave.textContent = qeSaveDefaultLabel;
            }
        };

        var performQeSave = function () {
            if (qeSaving) {
                return;
            }
            var pid = selectedPid();
            var period = selectedPeriod();
            if (!pid) {
                return;
            }
            var nrOn = qeNotRequired && qeNotRequired.classList.contains("btn-warning");
            if (!nrOn) {
                if (!qeIn || !qeOut) {
                    return;
                }
                var inNorm = normalizeTimeInput(qeIn.value, null);
                var outNorm = normalizeTimeInput(qeOut.value, inNorm.minutes);
                if (!inNorm.valid || !outNorm.valid || inNorm.minutes === null || outNorm.minutes === null || outNorm.minutes <= inNorm.minutes) {
                    qeIn.classList.toggle("is-invalid", !inNorm.valid || inNorm.minutes === null);
                    qeOut.classList.toggle("is-invalid", !outNorm.valid || outNorm.minutes === null || outNorm.minutes <= inNorm.minutes);
                    return;
                }
                qeIn.value = inNorm.normalized;
                qeOut.value = outNorm.normalized;
            }
            var row = applyQuickEntryToMatrix();
            if (!row) {
                return;
            }
            var button = row.querySelector(".save-patient-row");
            qeSaving = true;
            if (qeSave) {
                qeSave.disabled = true;
                qeSave.textContent = savingLabel;
            }
            saveRowViaFetch(row, button).then(function (data) {
                if (data && data.ok === true) {
                    updateProgress();
                    advanceSelection();
                }
            }).catch(function () {
                var box = row.querySelector(".visit-row-error");
                if (box) {
                    box.textContent = saveFailedMessage;
                }
                if (button) {
                    button.textContent = retryRowLabel;
                }
            }).finally(function () {
                resetQeSaveUi();
            });
        };

        if (qeSave) {
            qeSave.addEventListener("click", performQeSave);
        }
        [qeIn, qeOut].forEach(function (el) {
            if (!el) {
                return;
            }
            el.addEventListener("keydown", function (event) {
                if (event.key === "Enter") {
                    event.preventDefault();
                    if (!qeSaving) {
                        performQeSave();
                    }
                }
            });
        });
        if (qeNextPatient) {
            qeNextPatient.addEventListener("click", function () {
                var rows = getRows();
                var idx = qePatient ? qePatient.selectedIndex : 0;
                if (idx < rows.length - 1 && qePatient) {
                    qePatient.selectedIndex = idx + 1;
                    loadSlotIntoQuickEntry();
                    if (qeIn) {
                        qeIn.focus();
                    }
                }
            });
        }

        window.providerTeamsOnRowSaved = function () {
            updateProgress();
        };

        setSelectedPeriod(periodKeys[0]);
        refreshPatientOptions();
        updateProgress();
        loadSlotIntoQuickEntry();

        document.querySelectorAll(".visit-print-slot").forEach(function (el) {
            el.setAttribute("data-missed-label", el.querySelector(".missed-label")
                ? el.querySelector(".missed-label").textContent
                : "Not required");
        });
        visitForm.querySelectorAll(".duration.visit-meta-missed-text").forEach(function (el) {
            el.setAttribute("data-missed-label", el.textContent.trim());
        });
    }
}());