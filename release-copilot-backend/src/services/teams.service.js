const axios = require("axios");
require("dotenv").config();

const WEBHOOK_URL = process.env.TEAMS_WEBHOOK_URL;
const testMsg = {
  "type": "AdaptiveCard",
  "version": "1.4",
  "body": [
    {
      "type": "TextBlock",
      "text": "🚀 Release Dashboard",
      "weight": "Bolder",
      "size": "Medium"
    },

    {
      "type": "TextBlock",
      "text": "@{triggerBody()?['status']}",
      "weight": "Bolder",
      "size": "Large",
      "color": "@{if(equals(triggerBody()?['status'],'Ready'),'Good',if(equals(triggerBody()?['status'],'Risk'),'Attention','Warning'))}"
    },

    {
      "type": "TextBlock",
      "text": "Score: @{triggerBody()?['score']}%",
      "spacing": "Small"
    },

    {
      "type": "FactSet",
      "spacing": "Medium",
      "facts": [
        {
          "title": "Total SP",
          "value": "@{triggerBody()?['storyPoints']?['total']}"
        },
        {
          "title": "Completed",
          "value": "@{triggerBody()?['storyPoints']?['completed']}"
        },
        {
          "title": "Pending",
          "value": "@{triggerBody()?['storyPoints']?['pending']}"
        }
      ]
    },

    {
      "type": "TextBlock",
      "text": "⚠️ Blockers",
      "weight": "Bolder",
      "spacing": "Medium"
    },

    {
      "type": "TextBlock",
      "text": "@{if(empty(triggerBody()?['blockersText']),'No blockers 🎉',triggerBody()?['blockersText'])}",
      "wrap": true,
      "spacing": "Small"
    }
  ],

  "actions": [
    {
      "type": "Action.OpenUrl",
      "title": "🔗 Open Jira Board",
      "url": "@{triggerBody()?['jiraLink']}"
    }
  ]
}

exports.sendMessage = async (message) => {
  try {
    await axios.post(WEBHOOK_URL, testMsg); // todo: remove "test" and send actual message
  } catch (err) {
    console.error("Teams Error:", err.response?.data || err.message);
  }
};