// backend/models/Queue.js (UPDATED)

class Node {
    constructor(data) {
        this.data = data;
        this.next = null;
    }
}

class Queue {
    constructor() {
        this.front = null;
        this.rear = null;
        this.size = 0;
    }

    enqueue(passenger) {
        const newNode = new Node(passenger);
        
        if (this.rear === null) {
            this.front = this.rear = newNode;
        } else {
            this.rear.next = newNode;
            this.rear = newNode;
        }
        this.size++;
        return passenger;
    }

    dequeue() {
        if (this.isEmpty()) {
            return null;
        }
        
        const passenger = this.front.data;
        this.front = this.front.next;
        
        if (this.front === null) {
            this.rear = null;
        }
        
        this.size--;
        return passenger;
    }

    peek() {
        return this.isEmpty() ? null : this.front.data;
    }

    /**
     * Updated for better robustness.
     */
    isEmpty() {
        return this.size === 0;
    }

    getSize() {
        return this.size;
    }

    getAllPassengers() {
        const passengers = [];
        let current = this.front;
        
        while (current !== null) {
            passengers.push(current.data);
            current = current.next;
        }
        
        return passengers;
    }

    /**
     * ===============================================
     *           NEW FEATURE: "Queue Jumper"
     * ===============================================
     * Moves a passenger forward in the queue by a certain number of positions.
     * This involves complex linked list manipulation and is a great feature to demonstrate.
     * @param {number} passengerId The ID of the passenger to move.
     * @param {number} positionsToJump The number of spots to move forward.
     * @returns {boolean} True if the jump was successful, false otherwise.
     */
    jump(passengerId, positionsToJump) {
        // Can't jump in a small queue or if jumping 0 spots
        if (this.size <= 1 || positionsToJump <= 0) {
            return false;
        }

        let nodeToJump = null;
        let prevNodeToJump = null;
        let current = this.front;
        let prev = null;
        let jumpFromIndex = -1;
        let currentIndex = 0;

        // 1. Find the node we want to move ("nodeToJump") and its predecessor
        while (current !== null) {
            if (current.data.id === passengerId) {
                nodeToJump = current;
                prevNodeToJump = prev;
                jumpFromIndex = currentIndex;
                break;
            }
            prev = current;
            current = current.next;
            currentIndex++;
        }

        // If passenger not found or is already at the front, can't jump
        if (!nodeToJump || jumpFromIndex === 0) {
            return false;
        }

        // 2. Calculate the new target index
        const newIndex = Math.max(0, jumpFromIndex - positionsToJump);

        // If the jump doesn't change position, do nothing
        if (newIndex === jumpFromIndex) {
            return false;
        }

        // 3. Unlink the node from its original position
        if (prevNodeToJump) {
            prevNodeToJump.next = nodeToJump.next;
        }
        // If the node we're moving was the last one, we need to update the `rear` pointer
        if (this.rear === nodeToJump) {
            this.rear = prevNodeToJump;
        }

        // 4. Re-insert the node at the new position
        if (newIndex === 0) {
            // Case A: Jumping to the very front of the queue
            nodeToJump.next = this.front;
            this.front = nodeToJump;
        } else {
            // Case B: Jumping to a position in the middle of the queue
            let targetPrev = this.front;
            // Traverse to find the node *before* our new insertion point
            for (let i = 0; i < newIndex - 1; i++) {
                targetPrev = targetPrev.next;
            }
            // Insert the node
            nodeToJump.next = targetPrev.next;
            targetPrev.next = nodeToJump;
        }

        return true;
    }
}

module.exports = Queue;