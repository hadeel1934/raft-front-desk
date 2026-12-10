# RAFT Front Desk Website

## Project Overview
This project is a four-screen website for Richmond Area Family Therapy (RAFT), connected to an existing PostgreSQL database in Supabase.

The website includes:
- Home
- Client Lookup
- Dashboard
- Add/Edit Records

The website uses Supabase authentication with three staff roles: Admin, Scheduler, and Counselor.

## AI Tool Used
I used Bolt.new to generate, test, improve, and publish the website.

## Initial Prompt
I used the website-building brief provided in the First Four Screens assignment, including the RAFT 3 database table definitions and my Supabase connection information.

## Problems Encountered and Fixes
During development, Bolt initially reported that my Supabase database did not contain the raft schema. I verified in the Supabase SQL Editor that all 12 tables existed and that the database contained 10 clients and 8 appointments.

Bolt then checked the Supabase Data API and confirmed that the website was connected to the correct database.

I also encountered a problem where the Client Lookup screen did not display a client when signed in as Scheduler. I asked Bolt to investigate and correct the issue.

## Additional Change
After creating the initial working website, I asked Bolt to improve the Client Lookup screen.

The improvement added a clear "No clients found" message when a search has no matches, along with a "Clear search & show all clients" button.

This makes the client search easier for front-desk employees to use.

## Deployment
The website was published using Bolt hosting, and the source code was saved in a public GitHub repository.

**Live Website:** https://raft-front-desk-port-gkcd.bolt.host

**GitHub Repository:** https://github.com/hadeel1934/raft-front-desk
