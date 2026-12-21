const axios = require('axios');
const cfg = require('../config');

// Resolve debug flag from config (config.yml is source of truth)
const isDebug = () => cfg.DEBUG === true;

// Resolve nested emoji strings safely — emojis.json uses flat keys
const networkEmoji  = '[NET]';
const checkEmoji    = '[OK]';
const crossEmoji    = '[ERR]';

class PterodactylClient {
    constructor() {
        // Pterodactyl keys are optional — only used if configured
        const panelUrl    = cfg.PTERO?.PANEL_URL    || '';
        const apiKey      = cfg.PTERO?.API_KEY       || '';
        const userApiKey  = cfg.PTERO?.USER_API_KEY  || '';

        this.baseURL       = panelUrl.replace(/\/$/, '') + '/api/application';
        this.clientBaseURL = panelUrl.replace(/\/$/, '') + '/api/client';
        this.apiKey        = apiKey;
        this.userApiKey    = userApiKey;

        this.client = axios.create({
            baseURL: this.baseURL,
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        this.clientAPI = this.userApiKey ? axios.create({
            baseURL: this.clientBaseURL,
            headers: {
                'Authorization': `Bearer ${this.userApiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 60000
        }) : null;

        this.client.interceptors.request.use(
            (config) => {
                if (isDebug()) {
                    console.log(`${networkEmoji} API Request: ${config.method.toUpperCase()} ${config.url}`);
                }
                return config;
            },
            (error) => {
                console.error(`${crossEmoji} API Request Error:`, error);
                return Promise.reject(error);
            }
        );

        this.client.interceptors.response.use(
            (response) => {
                if (isDebug()) {
                    console.log(`${checkEmoji} API Response: ${response.status} ${response.config.url}`);
                }
                return response;
            },
            (error) => {
                console.error(`${crossEmoji} API Response Error:`, error.response?.status, error.response?.data);
                return Promise.reject(this.handleApiError(error));
            }
        );

        if (this.clientAPI) {
            this.clientAPI.interceptors.request.use(
                (config) => {
                    if (isDebug()) {
                        console.log(`${networkEmoji} Client API Request: ${config.method.toUpperCase()} ${config.url}`);
                    }
                    return config;
                },
                (error) => {
                    console.error(`${crossEmoji} Client API Request Error:`, error);
                    return Promise.reject(error);
                }
            );

            this.clientAPI.interceptors.response.use(
                (response) => {
                    if (isDebug()) {
                        console.log(`${checkEmoji} Client API Response: ${response.status} ${response.config.url}`);
                    }
                    return response;
                },
                (error) => {
                    console.error(`${crossEmoji} Client API Response Error:`, error.response?.status, error.response?.data);
                    return Promise.reject(this.handleApiError(error));
                }
            );
        }
    }


    handleApiError(error) {
        return new Error('Panel request failed (' + (error.response?.status || error.code || 'offline') + ')');
    }
}

module.exports = PterodactylClient;
