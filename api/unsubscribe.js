// Vercel Serverless Function - Unsubscribe API
// POST /api/unsubscribe

const fs = require('fs');
const path = require('path');

export default async function handler(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }
    
    try {
        const { email } = req.body;
        
        if (!email || !email.includes('@')) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid email address' 
            });
        }
        
        // Load existing unsubscribes
        let unsubscribes = { emails: [] };
        const dataPath = '/tmp/unsubscribes.json'; // Vercel serverless uses /tmp
        
        try {
            if (fs.existsSync(dataPath)) {
                unsubscribes = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
            }
        } catch (e) {
            // File doesn't exist or is corrupt, start fresh
        }
        
        // Add new unsubscribe
        const normalizedEmail = email.toLowerCase().trim();
        
        if (!unsubscribes.emails.includes(normalizedEmail)) {
            unsubscribes.emails.push(normalizedEmail);
            
            // Add metadata
            if (!unsubscribes.history) unsubscribes.history = [];
            unsubscribes.history.push({
                email: normalizedEmail,
                timestamp: new Date().toISOString(),
                ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress
            });
            
            // Save to file
            fs.writeFileSync(dataPath, JSON.stringify(unsubscribes, null, 2));
        }
        
        // Also trigger webhook to workspace (optional)
        try {
            await fetch('https://your-webhook-url.com/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    email: normalizedEmail,
                    timestamp: new Date().toISOString()
                })
            });
        } catch (webhookError) {
            // Webhook failed, but unsubscribe still recorded
            console.error('Webhook failed:', webhookError);
        }
        
        return res.status(200).json({ 
            success: true,
            message: 'Successfully unsubscribed'
        });
        
    } catch (error) {
        console.error('Unsubscribe error:', error);
        return res.status(500).json({ 
            success: false, 
            error: 'Internal server error' 
        });
    }
}
