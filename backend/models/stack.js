class StackNode {
    constructor(data) {
        this.data = data;
        this.next = null;
    }
}

class Stack {
    constructor() {
        this.top = null;
        this.size = 0;
    }

    push(item) {
        const newNode = new StackNode(item);
        newNode.next = this.top;
        this.top = newNode;
        this.size++;
        return item;
    }

    pop() {
        if (this.isEmpty()) {
            return null;
        }
        
        const item = this.top.data;
        this.top = this.top.next;
        this.size--;
        return item;
    }

    peek() {
        return this.isEmpty() ? null : this.top.data;
    }

    isEmpty() {
        return this.top === null;
    }

    getSize() {
        return this.size;
    }

    toArray() {
        const items = [];
        let current = this.top;
        
        while (current !== null) {
            items.push(current.data);
            current = current.next;
        }
        
        return items;
    }

    clear() {
        this.top = null;
        this.size = 0;
    }

    find(predicate) {
        let current = this.top;
        while (current) {
            if (predicate(current.data)) return current.data;
            current = current.next;
        }
        return null;
    }
}

module.exports = Stack;