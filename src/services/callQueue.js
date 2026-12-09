class CallQueue {

    constructor(students = []) {

        this.students = students;

        this.currentIndex = 0;

    }

    current() {

        return this.students[this.currentIndex];

    }

    next() {

        this.currentIndex++;

    }

    hasNext() {

        return this.currentIndex < this.students.length;

    }

    reset() {

        this.currentIndex = 0;

    }

}

export default CallQueue;