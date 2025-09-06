document.addEventListener('DOMContentLoaded', () => {
    const classSelector = document.getElementById('class-selector');
    const sectionSelector = document.getElementById('section-selector');
    const startBtn = document.getElementById('start-attendance-btn');
    const setupSection = document.getElementById('setup-section');
    const scannerSection = document.getElementById('scanner-section');
    const qrReader = document.getElementById('qr-reader');
    const scanResult = document.getElementById('scan-result');
    const progressSection = document.getElementById('attendance-progress');
    const progressList = document.getElementById('progress-list');
    const saveBtn = document.getElementById('save-attendance-btn');

    let students = [];
    let selectedClassStudents = [];
    let html5QrCode;

    // Fetch student data
    fetch('students.json')
        .then(response => response.json())
        .then(data => {
            students = data;
            populateSelectors();
        })
        .catch(error => console.error('Error loading students.json:', error));

    function populateSelectors() {
        const classes = [...new Set(students.map(s => s.class))];
        classes.forEach(c => {
            const option = document.createElement('option');
            option.value = c;
            option.textContent = `Class ${c}`;
            classSelector.appendChild(option);
        });

        classSelector.addEventListener('change', () => {
            sectionSelector.innerHTML = '<option value="">Select Section</option>';
            const selectedClass = classSelector.value;
            if (selectedClass) {
                const sections = [...new Set(students.filter(s => s.class === selectedClass).map(s => s.section))];
                sections.forEach(s => {
                    const option = document.createElement('option');
                    option.value = s;
                    option.textContent = `Section ${s}`;
                    sectionSelector.appendChild(option);
                });
            }
        });
    }

    startBtn.addEventListener('click', () => {
        const selectedClass = classSelector.value;
        const selectedSection = sectionSelector.value;

        if (!selectedClass || !selectedSection) {
            alert('Please select both class and section.');
            return;
        }

        selectedClassStudents = students
            .filter(s => s.class === selectedClass && s.section === selectedSection)
            .map(s => ({ ...s, status: 'absent' })) // Add attendance status
            .sort((a, b) => a.roll.localeCompare(b.roll)); // Sort by roll number

        if (selectedClassStudents.length === 0) {
            alert('No students found for the selected class and section.');
            return;
        }

        setupSection.classList.add('hidden');
        scannerSection.classList.remove('hidden');
        progressSection.classList.remove('hidden');
        saveBtn.classList.remove('hidden');

        updateProgress();
        startScanner();
    });

    function startScanner() {
        html5QrCode = new Html5Qrcode("qr-reader");
        const config = { fps: 10, qrbox: { width: 250, height: 250 } };

        // ✅ FIXED: Get camera list and pick back camera if available
        Html5Qrcode.getCameras().then(cameras => {
            if (cameras && cameras.length) {
                const cameraId = cameras.length > 1
                    ? cameras[cameras.length - 1].id // Prefer back camera
                    : cameras[0].id;

                html5QrCode.start(cameraId, config, onScanSuccess)
                    .catch(err => {
                        console.error("Unable to start scanning.", err);
                        scanResult.textContent = "Error: Could not start QR scanner.";
                        scanResult.className = 'result-error';
                    });
            } else {
                scanResult.textContent = "No cameras found on this device.";
                scanResult.className = 'result-error';
            }
        }).catch(err => {
            console.error("Camera access error:", err);
            scanResult.textContent = "Error: Unable to access camera.";
            scanResult.className = 'result-error';
        });
    }

    function onScanSuccess(decodedText) {
        scanResult.textContent = ''; // Clear previous message
        const [schoolId, qrClass, qrSection, qrRoll] = decodedText.split('_');

        const selectedClass = classSelector.value;
        const selectedSection = sectionSelector.value;

        if (qrClass !== selectedClass || qrSection !== selectedSection) {
            scanResult.textContent = `Error: This QR code is for Class ${qrClass}-${qrSection}, not the selected class.`;
            scanResult.className = 'result-error';
            return;
        }

        const student = selectedClassStudents.find(s => s.roll === qrRoll && s.schoolId === schoolId);

        if (student) {
            if (student.status === 'present') {
                scanResult.textContent = `${student.name} (Roll: ${student.roll}) is already marked present.`;
                scanResult.className = 'result-success';
            } else {
                student.status = 'present';
                scanResult.textContent = `Success: ${student.name} (Roll: ${student.roll}) marked present.`;
                scanResult.className = 'result-success';
                updateProgress();
            }
        } else {
            scanResult.textContent = `Error: Student with Roll No ${qrRoll} not found in this class.`;
            scanResult.className = 'result-error';
        }
    }

    function updateProgress() {
        progressList.innerHTML = '';
        selectedClassStudents.forEach(student => {
            const card = document.createElement('div');
            card.className = `student-card ${student.status}`;
            card.innerHTML = `<p>${student.name}</p><p>Roll: ${student.roll}</p>`;
            progressList.appendChild(card);
        });
    }

    saveBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to end and save the attendance?')) {
            html5QrCode.stop().then(() => {
                const now = new Date();
                const attendanceRecord = {
                    date: now.toISOString().slice(0, 10),
                    time: now.toTimeString().slice(0, 8),
                    class: classSelector.value,
                    section: sectionSelector.value,
                    attendance: selectedClassStudents
                };

                // Save to local storage for history page
                let history = JSON.parse(localStorage.getItem('attendanceHistory')) || [];
                history.unshift(attendanceRecord); // Add to the beginning
                localStorage.setItem('attendanceHistory', JSON.stringify(history));

                // Download as JSON file
                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(attendanceRecord, null, 2));
                const downloadAnchorNode = document.createElement('a');
                const fileName = `attendance_${attendanceRecord.class}-${attendanceRecord.section}_${attendanceRecord.date}.json`;
                downloadAnchorNode.setAttribute("href", dataStr);
                downloadAnchorNode.setAttribute("download", fileName);
                document.body.appendChild(downloadAnchorNode);
                downloadAnchorNode.click();
                downloadAnchorNode.remove();

                alert('Attendance saved successfully!');
                scannerSection.classList.add('hidden');
                progressSection.classList.add('hidden');
                setupSection.classList.remove('hidden');
            }).catch(err => console.error("Failed to stop the scanner.", err));
        }
    });
});
