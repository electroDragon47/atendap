document.addEventListener('DOMContentLoaded', () => {
    const historyList = document.getElementById('history-list');

    const history = JSON.parse(localStorage.getItem('attendanceHistory')) || [];

    if (history.length === 0) {
        historyList.innerHTML = '<p>No attendance records found.</p>';
        return;
    }

    historyList.innerHTML = ''; // Clear the default message

    history.forEach(record => {
        const recordDiv = document.createElement('div');
        recordDiv.className = 'record';

        const presentCount = record.attendance.filter(s => s.status === 'present').length;
        const totalCount = record.attendance.length;

        recordDiv.innerHTML = `
            <h3>Class ${record.class} - Section ${record.section}</h3>
            <p><strong>Date:</strong> ${record.date} | <strong>Time:</strong> ${record.time}</p>
            <p><strong>Summary:</strong> ${presentCount} / ${totalCount} present</p>
            <div class="student-list">
                ${record.attendance.map(student => `
                    <p class="${student.status}">
                        <strong>Roll ${student.roll}:</strong> ${student.name} - ${student.status.charAt(0).toUpperCase() + student.status.slice(1)}
                    </p>
                `).join('')}
            </div>
        `;

        historyList.appendChild(recordDiv);
    });
});