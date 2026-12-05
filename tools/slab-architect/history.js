export class EditHistory {
 constructor(limit=100){this.limit=limit;this.undoStack=[];this.redoStack=[];}
 record(before,after){if(JSON.stringify(before.model)===JSON.stringify(after.model))return false;this.undoStack.push({before:structuredClone(before),after:structuredClone(after)});if(this.undoStack.length>this.limit)this.undoStack.shift();this.redoStack=[];return true;}
 undo(){const entry=this.undoStack.pop();if(!entry)return null;this.redoStack.push(entry);return structuredClone(entry.before);}
 redo(){const entry=this.redoStack.pop();if(!entry)return null;this.undoStack.push(entry);return structuredClone(entry.after);}
 get canUndo(){return this.undoStack.length>0;}get canRedo(){return this.redoStack.length>0;}
}
