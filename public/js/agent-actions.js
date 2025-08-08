class AgentActions {
    constructor() {
        this.actionDisplay = document.getElementById('action-items-display');
        this.responseDisplay = document.getElementById('agent-responses');
        this.actionHistory = [];
        this.responseHistory = [];
        this.contextMemory = {
            currentJira: null,
            currentTopic: null,
            lastAction: null
        };
    }

    processTranscriptMessage(message) {
        // First try to find JSON-like content in the message
        const jsonMatch = message.match(/\{.*\}/s);
        if (jsonMatch) {
            try {
                const data = JSON.parse(jsonMatch[0]);
                if (data.type === 'actionConfirmation') {
                    // Extract the action text and remove JSON formatting
                    let actionText = data.action;
                    // Remove any JSON-like formatting
                    actionText = actionText.replace(/["{}]/g, '');
                    
                    this.displayAction({
                        type: 'actionConfirmation',
                        action: actionText,
                        confidence: data.confidence || 'medium'
                    });
                    return;
                }
            } catch (e) {
                console.log('Not a valid JSON action message:', e);
            }
        }

        // If no JSON found, check for action keywords and context
        const actionKeywords = [
            'create', 'update', 'delete', 'fix', 'implement', 
            'add', 'remove', 'change', 'jira', 'ticket',
            'document', 'write', 'modify', 'improve', 'send',
            'message', 'tell', 'notify', 'inform', 'assign',
            'schedule', 'book', 'appointment', 'meet'
        ];
        
        const messageLower = message.toLowerCase();
        
        // Check for context continuation
        const isContextContinuation = this.checkContextContinuation(messageLower);
        
        const hasAction = actionKeywords.some(keyword => messageLower.includes(keyword)) || isContextContinuation;
        
        if (hasAction) {
            // Extract the action part (usually after "I think we need to" or similar phrases)
            const actionPhrases = [
                'we need to',
                'we should',
                'let\'s',
                'please',
                'can you',
                'could you',
                'i need to',
                'i think',
                'once that is',
                'after that',
                'i\'ll',
                'i will'
            ];
            
            let actionText = message;
            for (const phrase of actionPhrases) {
                const index = messageLower.indexOf(phrase);
                if (index !== -1) {
                    actionText = message.substring(index + phrase.length).trim();
                    // Remove any trailing punctuation
                    actionText = actionText.replace(/[.,!?]$/, '');
                    break;
                }
            }
            
            // Clean up the action text
            actionText = actionText.replace(/^(and|but|so|then|after that)\s+/i, '');
            actionText = actionText.replace(/\s+(uh|um)\s+/g, ' ');
            actionText = actionText.trim();
            
            if (actionText) {
                // Enhance action with context if needed
                actionText = this.enhanceActionWithContext(actionText);
                
                this.displayAction({
                    type: 'actionConfirmation',
                    action: actionText,
                    confidence: isContextContinuation ? 'high' : 'low'
                });
            }
        }
    }

    checkContextContinuation(message) {
        // Check if this message is continuing a previous context
        if (this.contextMemory.currentJira) {
            // Check for JIRA-related continuations
            if (message.includes('assign') || message.includes('to') || 
                message.includes('priority') || message.includes('description')) {
                return true;
            }
        }
        return false;
    }

    enhanceActionWithContext(actionText) {
        const lowerAction = actionText.toLowerCase();
        
        // Handle JIRA context
        if (this.contextMemory.currentJira) {
            if (lowerAction.includes('assign') && lowerAction.includes('to')) {
                const assignee = lowerAction.match(/assign(?:\s+\w+)?\s+to\s+(\w+)/i)?.[1];
                if (assignee) {
                    return `Assign the JIRA ticket ${this.contextMemory.currentJira} to ${assignee}`;
                }
            }
        }

        // Enhance action text based on context
        if (lowerAction.includes('jira') || lowerAction.includes('ticket')) {
            // Store JIRA context for future reference
            this.contextMemory.currentJira = 'TASK-' + Math.floor(Math.random() * 1000);
            this.contextMemory.currentTopic = 'jira';
        } else if (lowerAction.includes('schedule') || lowerAction.includes('appointment')) {
            this.contextMemory.currentTopic = 'appointment';
        }

        return actionText;
    }

    displayAction(actionData) {
        // Check if this action is similar to any recent actions to avoid duplicates
        const recentActions = this.actionHistory.slice(-5); // Check last 5 actions
        const isDuplicate = recentActions.some(action => 
            action.action.action.toLowerCase() === actionData.action.toLowerCase() &&
            action.status === 'pending'
        );

        if (isDuplicate) {
            console.log('Skipping duplicate action:', actionData.action);
            return;
        }

        const actionId = Date.now();
        const timestamp = new Date();
        
        const newAction = {
            id: actionId,
            action: actionData,
            timestamp: timestamp,
            status: 'pending'
        };
        
        this.actionHistory.push(newAction);
        this.renderActionHistory();
    }

    renderActionHistory() {
        let html = '<div class="action-history">';
        
        // Sort actions by timestamp, newest first
        const sortedHistory = [...this.actionHistory].sort((a, b) => b.timestamp - a.timestamp);
        
        sortedHistory.forEach(action => {
            html += this.renderActionItem(action);
        });
        
        html += '</div>';
        this.actionDisplay.innerHTML = html;

        // Add event listeners after rendering
        sortedHistory.forEach(action => {
            if (action.status === 'pending') {
                const actionElement = document.getElementById(`action-${action.id}`);
                if (actionElement) {
                    const confirmBtn = actionElement.querySelector('.confirm-btn');
                    const denyBtn = actionElement.querySelector('.deny-btn');
                    const modifyBtn = actionElement.querySelector('.modify-btn');

                    if (confirmBtn) {
                        confirmBtn.addEventListener('click', () => this.handleAction(action.id, 'confirm'));
                    }
                    if (denyBtn) {
                        denyBtn.addEventListener('click', () => this.handleAction(action.id, 'deny'));
                    }
                    if (modifyBtn) {
                        modifyBtn.addEventListener('click', () => this.handleAction(action.id, 'modify'));
                    }
                }
            }
        });
    }

    renderActionItem(action) {
        if (action.status === 'pending') {
            return `
                <div class="action-item" id="action-${action.id}">
                    <div class="action-header">
                        <span class="action-timestamp">${action.timestamp.toLocaleTimeString()}</span>
                        <span class="action-confidence ${action.action.confidence}">${action.action.confidence}</span>
                    </div>
                    <div class="action-content">
                        <p>${action.action.action}</p>
                    </div>
                    <div class="action-buttons">
                        <button class="action-btn confirm-btn">Confirm</button>
                        <button class="action-btn deny-btn">Deny</button>
                        <button class="action-btn modify-btn">Modify</button>
                    </div>
                </div>
            `;
        } else {
            const statusClass = action.status === 'confirmed' ? 'confirmed' : 'denied';
            return `
                <div class="action-item ${statusClass}" id="action-${action.id}">
                    <div class="action-header">
                        <span class="action-timestamp">${action.timestamp.toLocaleTimeString()}</span>
                        <span class="action-status">${action.status}</span>
                    </div>
                    <div class="action-content">
                        <p>${action.action.action}</p>
                        <small>${action.status} at ${action.completedAt.toLocaleTimeString()}</small>
                    </div>
                </div>
            `;
        }
    }

    generateAgentResponse(action) {
        const actionText = action.action.action.toLowerCase();
        let response = '';

        // Extract key entities and context from the action
        const entities = {
            person: actionText.match(/(?:to|with|from|notify|tell|message|assign)\s+(\w+)/i)?.[1],
            system: actionText.match(/(?:in|on|using|via|through)\s+(\w+)/i)?.[1],
            item: actionText.match(/(?:the|a|an)\s+(\w+(?:\s+\w+)*?)(?:\s+(?:for|to|in|on|with|about))/i)?.[1],
            time: actionText.match(/(?:at|on|for)\s+([\w\s:]+(?:am|pm|AM|PM)?)/i)?.[1],
            location: actionText.match(/(?:at|in)\s+([\w\s]+(?:office|hospital|clinic|building|room))/i)?.[1]
        };

        // Generate placeholder values
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + Math.floor(Math.random() * 7) + 1);
        const timeSlots = ['9:00 AM', '10:30 AM', '2:00 PM', '3:30 PM', '4:15 PM'];
        const randomTime = timeSlots[Math.floor(Math.random() * timeSlots.length)];
        const locations = ['Main Office', 'Downtown Medical Center', 'City Hospital', 'North Medical Plaza', 'South Medical Center'];
        const randomLocation = locations[Math.floor(Math.random() * locations.length)];
        const doctors = ['Dr. Anderson', 'Dr. Williams', 'Dr. Martinez', 'Dr. Thompson', 'Dr. Lee'];
        const randomDoctor = doctors[Math.floor(Math.random() * doctors.length)];

        // Handle different types of management tasks with context awareness
        if (actionText.includes('assign') && this.contextMemory.currentJira) {
            // This is a JIRA assignment action following a ticket creation
            response = `Updated JIRA ticket ${this.contextMemory.currentJira}
Assigned to: ${entities.person || 'the team'}
Status: In Progress
Next steps: Assignee will be notified and can begin work on the issue`;
        }
        else if (actionText.includes('jira') || actionText.includes('ticket')) {
            const jiraId = 'TASK-' + Math.floor(Math.random() * 1000);
            this.contextMemory.currentJira = jiraId;
            this.contextMemory.currentTopic = 'jira';

            // Extract the actual issue from the action text
            let description = actionText;
            const jiraIndex = actionText.indexOf('jira');
            const ticketIndex = actionText.indexOf('ticket');
            if (jiraIndex !== -1 || ticketIndex !== -1) {
                const startIndex = Math.max(jiraIndex, ticketIndex);
                description = actionText.substring(0, startIndex).trim();
            }

            response = `Created JIRA ticket ${jiraId} for tracking
Type: Development Issue
Priority: ${actionText.includes('urgent') ? 'High' : 'Medium'}
Status: Open
Description: ${description || action.action.action}
Next steps: Please assign an owner and set sprint priority`;
        }
        else if (actionText.includes('doctor') || actionText.includes('medical') || actionText.includes('not feeling well')) {
            const symptoms = actionText.match(/(?:feeling|having|with)\s+([^.,]+)/i)?.[1] || 'health concerns';
            
            response = `Medical appointment has been scheduled based on your availability
Doctor: ${randomDoctor} (General Physician)
Date: ${futureDate.toLocaleDateString()}
Time: ${randomTime}
Location: ${randomLocation}
Duration: 30 minutes
Reason: ${symptoms}

Additional Info:
- Please arrive 15 minutes before your appointment
- Bring any relevant medical records
- Insurance card required
- Appointment confirmation will be sent to your email`;
        }
        else if (actionText.includes('schedule') || actionText.includes('meeting')) {
            const attendees = entities.person ? [entities.person] : ['Team Lead', 'Product Manager'];
            const meetingType = actionText.includes('review') ? 'Review Meeting' : 
                              actionText.includes('planning') ? 'Planning Session' : 
                              actionText.includes('sync') ? 'Sync-up Meeting' : 'Team Meeting';
            
            response = `${meetingType} has been scheduled
Date: ${futureDate.toLocaleDateString()}
Time: ${entities.time || randomTime}
Duration: 45 minutes
Location: Conference Room A (or join via Zoom)
Attendees: ${attendees.join(', ')}

Additional Info:
- Calendar invites sent to all attendees
- Zoom link included in invitation
- Meeting agenda will be shared 1 hour before
- Please update your attendance status`;
        }
        else if (actionText.includes('message') || actionText.includes('notify') || actionText.includes('tell')) {
            const channels = ['Slack', 'Email', 'Teams'];
            const randomChannel = channels[Math.floor(Math.random() * channels.length)];
            const urgency = actionText.includes('urgent') ? 'High Priority' : 'Normal Priority';
            
            response = `Message delivered to ${entities.person || 'the team'}
Channel: ${entities.system || randomChannel}
Time: ${new Date().toLocaleTimeString()}
Priority: ${urgency}
Content: ${action.action.action}

Delivery Status: Sent and Received
Follow-up: Recipients will be notified to acknowledge`;
        }
        else if (actionText.includes('remind') || actionText.includes('followup')) {
            response = `Reminder has been scheduled
For: ${entities.person || 'you'}
Date: ${futureDate.toLocaleDateString()}
Time: ${entities.time || randomTime}
Priority: ${actionText.includes('urgent') ? 'High' : 'Normal'}
About: ${action.action.action}

Additional Info:
- Notification will be sent 15 minutes before
- Reminder will be added to your calendar
- Follow-up notifications enabled`;
        }
        else {
            // Convert any implementation/fix request into a task creation response
            if (actionText.match(/(?:fix|implement|update|change|modify)/i)) {
                const jiraId = 'TASK-' + Math.floor(Math.random() * 1000);
                response = `Development task has been created
Tracking ID: ${jiraId}
Type: Technical Implementation
Priority: ${actionText.includes('urgent') ? 'High' : 'Medium'}
Sprint: Current Sprint (ends ${futureDate.toLocaleDateString()})
Assigned to: ${entities.person || 'Development Team'}
Status: Ready for Development

Next Steps:
- Technical assessment needed
- Resource allocation pending
- Sprint planning update required`;
            } else {
                response = `General task has been logged
Type: Business Request
Due Date: ${futureDate.toLocaleDateString()}
Assigned to: ${entities.person || 'Team'}
Priority: Normal
Description: ${action.action.action}

Next Steps:
- Awaiting task review
- Resource assignment pending
- Timeline to be confirmed`;
            }
        }

        // Store last action for context
        this.contextMemory.lastAction = {
            type: this.contextMemory.currentTopic,
            text: actionText,
            timestamp: new Date()
        };

        return {
            text: response,
            timestamp: new Date(),
            actionId: action.id
        };
    }

    displayAgentResponse(response) {
        this.responseHistory.push(response);
        this.renderResponseHistory();
    }

    renderResponseHistory() {
        if (!this.responseDisplay) return;

        let html = '<div class="response-history">';
        
        // Sort responses by timestamp, newest first
        const sortedResponses = [...this.responseHistory].sort((a, b) => b.timestamp - a.timestamp);
        
        sortedResponses.forEach(response => {
            html += `
                <div class="response-item" id="response-${response.actionId}">
                    <div class="response-header">
                        <span class="response-timestamp">${response.timestamp.toLocaleTimeString()}</span>
                    </div>
                    <div class="response-content">
                        <p>${response.text}</p>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        this.responseDisplay.innerHTML = html;
    }

    handleAction(actionId, actionType) {
        const action = this.actionHistory.find(a => a.id === actionId);
        if (!action || action.status !== 'pending') return;

        switch (actionType) {
            case 'confirm':
                action.status = 'confirmed';
                action.completedAt = new Date();
                // Generate and display agent response
                const response = this.generateAgentResponse(action);
                this.displayAgentResponse(response);
                break;
            case 'deny':
                action.status = 'denied';
                action.completedAt = new Date();
                break;
            case 'modify':
                this.showModifyDialog(action);
                return;
        }

        this.renderActionHistory();
    }

    showModifyDialog(action) {
        const actionElement = document.getElementById(`action-${action.id}`);
        if (!actionElement) return;

        actionElement.innerHTML = `
            <div class="modify-dialog">
                <h3>Modify Action</h3>
                <textarea id="modified-action-${action.id}" rows="3">${action.action.action}</textarea>
                <div class="modify-buttons">
                    <button class="action-btn save-btn">Save & Confirm</button>
                    <button class="action-btn cancel-btn">Cancel</button>
                </div>
            </div>
        `;

        const saveBtn = actionElement.querySelector('.save-btn');
        const cancelBtn = actionElement.querySelector('.cancel-btn');

        saveBtn.addEventListener('click', () => {
            const modifiedAction = document.getElementById(`modified-action-${action.id}`).value;
            action.action.action = modifiedAction;
            this.handleAction(action.id, 'confirm');
        });

        cancelBtn.addEventListener('click', () => {
            this.renderActionHistory();
        });
    }
}

// Initialize the agent actions handler
const agentActions = new AgentActions();

// Export for use in other files
export default agentActions; 